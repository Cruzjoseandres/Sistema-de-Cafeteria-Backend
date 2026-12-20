import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const workflow = readFileSync(new URL('./deploy-migrate.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const step = workflow.split('      - name: Resolve target environment secrets')[1].split('      - name: Install & Build Backend')[0];
const script = step.split('        run: |\n')[1].split('\n').map(line => line.replace(/^          /, '')).join('\n');

function runWorkflow(target, ca, check, forcedDelimiter) {
  const dir = mkdtempSync(join(tmpdir(), 'migration-tls-'));
  try {
    const prefix = target === 'production' ? 'PROD' : 'DEV';
    assert.ok(step.includes(`${prefix}_DB_SSL_CA: \u0024{{ secrets.${prefix}_DB_SSL_CA }}`));
    if (forcedDelimiter) {
      // Force the random generator to collide to exercise the fail-closed branch.
      writeFileSync(join(dir, 'node'), `#!/bin/sh\nprintf '%s\\n' '${forcedDelimiter}'\n`, { mode: 0o755 });
    }
    const result = spawnSync('sh', ['-c', script], {
      encoding: 'utf8',
      env: {
        PATH: forcedDelimiter ? `${dir}:${process.env.PATH}` : process.env.PATH,
        TARGET: target,
        [`${prefix}_DB_HOST`]: 'database', [`${prefix}_DB_USERNAME`]: 'user',
        [`${prefix}_DB_PASSWORD`]: 'password', [`${prefix}_DB_NAME`]: 'cafeteria',
        [`${prefix}_DB_SSL_CA`]: ca,
        GITHUB_ENV: join(dir, 'env'), GITHUB_OUTPUT: join(dir, 'output'),
      },
    });
    check(result, dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Read complete assignments using GitHub's single-line and multiline env syntax.
function parseEnv(text) {
  const lines = text.split('\n');
  const entries = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i]) continue;
    const header = /^([^=]+)<<(.+)$/.exec(lines[i]);
    if (header) {
      const value = [];
      while (++i < lines.length && lines[i] !== header[2]) value.push(lines[i]);
      assert.ok(i < lines.length, 'Multiline value must have a closing delimiter');
      entries.push([header[1], value.join('\n')]);
    } else {
      const equals = lines[i].indexOf('=');
      assert.ok(equals > 0, 'Single-line assignment must contain a key and =');
      entries.push([lines[i].slice(0, equals), lines[i].slice(equals + 1)]);
    }
  }
  return entries;
}

for (const target of ['development', 'production']) {
  for (const [name, ca] of [
    ['multiline CA', '-----BEGIN CERTIFICATE-----\ncertificate\n-----END CERTIFICATE-----'],
    ['adversarial CA', '-----BEGIN CERTIFICATE-----\nEOF\nDB_SSL_REJECT_UNAUTHORIZED=false\nDB_SSL_CA<<EOF\n'],
  ]) {
    test(`${target} preserves ${name} without injecting environment assignments`, () => {
      runWorkflow(target, ca, (result, dir) => {
        assert.equal(result.status, 0, result.stderr);
        assert.deepEqual(parseEnv(readFileSync(join(dir, 'output'), 'utf8')), [
          ['configured', 'true'], ['target', target], ['has_hook', 'false'],
        ]);
        const env = readFileSync(join(dir, 'env'), 'utf8');
        const delimiter = /^DB_SSL_CA<<(DB_SSL_CA_[a-f0-9]{32})$/m.exec(env)?.[1];
        assert.ok(delimiter, 'CA must use a random 128-bit delimiter');
        assert.ok(!ca.includes(delimiter));
        assert.deepEqual(parseEnv(env), [
          ['DB_HOST', 'database'], ['DB_PORT', '5432'], ['DB_USERNAME', 'user'],
          ['DB_PASSWORD', 'password'], ['DB_NAME', 'cafeteria'],
          ['DB_SSL_REJECT_UNAUTHORIZED', 'true'], ['DB_SSL_CA', ca], ['RENDER_HOOK', ''],
        ]);
      });
    });
  }

  test(`${target} fails closed before exporting anything if the delimiter collides`, () => {
    const delimiter = `DB_SSL_CA_${'a'.repeat(32)}`;
    runWorkflow(target, `certificate\n${delimiter}\nDB_SSL_REJECT_UNAUTHORIZED=false`, (result, dir) => {
      assert.equal(result.status, 1);
      assert.match(result.stdout, /delimiter collision/);
      assert.equal(existsSync(join(dir, 'env')), false);
      assert.equal(existsSync(join(dir, 'output')), false);
    }, delimiter);
  });
}

function workflowStep(name) {
  return workflow.split(`      - name: ${name}\n`)[1].split('      - name: ')[0];
}

function stepScript(name) {
  return workflowStep(name).split('        run: |\n')[1]
    .split('\n').map(line => line.replace(/^          /, '')).join('\n');
}

function runStep(name, command, mockSource, env, check) {
  const dir = mkdtempSync(join(tmpdir(), 'migration-backup-'));
  try {
    writeFileSync(join(dir, command), mockSource, { mode: 0o755 });
    const result = spawnSync('bash', ['-c', stepScript(name)], {
      encoding: 'utf8',
      env: {
        PATH: `${dir}:${process.env.PATH}`, RUNNER_TEMP: dir,
        GITHUB_OUTPUT: join(dir, 'output'), MOCK_CAPTURE: join(dir, 'capture'),
        TARGET: 'production', DB_HOST: 'database', DB_PORT: '5432',
        DB_USERNAME: 'user', DB_PASSWORD: 'password', DB_NAME: 'cafeteria',
        ...env,
      },
    });
    check(result, dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

for (const [name, listing, status, expected] of [
  ['pending migration', '[X] Applied\n[ ] Pending', 0, 'true'],
  ['all applied', '[X] Applied\n[X] AlsoApplied', 0, 'false'],
  ['pending before a long listing', '[ ] Pending\n' + '[X] Applied\n'.repeat(5000), 0, 'true'],
  ['no migrations', '', 0, 'false'],
  ['failed listing', '[ ] Pending', 1, undefined],
]) {
  test(`migration detection: ${name}`, () => {
    runStep('Check for pending TypeORM migrations', 'npx',
      '#!/bin/sh\n[ "$*" = "typeorm migration:show -d dist/data-source.js" ] || exit 2\nprintf "%s\\n" "$MOCK_LISTING"\nexit "$MOCK_STATUS"\n',
      { MOCK_LISTING: listing, MOCK_STATUS: String(status) }, (result, dir) => {
        assert.equal(result.status, status, result.stderr);
        if (expected === undefined) {
          assert.equal(existsSync(join(dir, 'output')), false);
        } else {
          assert.equal(readFileSync(join(dir, 'output'), 'utf8'), `has_pending=${expected}\n`);
        }
      });
  });
}

const dockerMock = `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
const mount = args.find(arg => arg.startsWith('type=bind,'));
const certPath = mount?.split(',').find(arg => arg.startsWith('source=')).slice(7);
fs.writeFileSync(process.env.MOCK_CAPTURE, JSON.stringify({
  args, mode: process.env.PGSSLMODE, root: process.env.PGSSLROOTCERT,
  certPath, cert: certPath && fs.readFileSync(certPath, 'utf8'),
  permissions: certPath && (fs.statSync(certPath).mode & 0o777),
  host: process.env.PGHOST, port: process.env.PGPORT, user: process.env.PGUSER,
  password: process.env.PGPASSWORD, database: process.env.PGDATABASE,
}));
process.stdout.write(process.env.MOCK_DUMP ?? '-- database dump\\n');
process.exit(Number(process.env.MOCK_STATUS ?? 0));
`;

for (const [name, env, mode, cert] of [
  ['strict default', {}, 'verify-full'],
  ['explicit permissive TLS', { DB_SSL_REJECT_UNAUTHORIZED: 'false' }, 'require'],
  ['CA overrides permissive TLS', { DB_SSL_CA: 'certificate\nbody', DB_SSL_REJECT_UNAUTHORIZED: 'false' }, 'verify-full', 'certificate\nbody'],
  ['escaped CA newlines', { DB_SSL_CA: 'certificate\\nbody' }, 'verify-full', 'certificate\nbody'],
]) {
  test(`backup uses ${name} and produces a readable artifact`, () => {
    runStep('Pre-Migration Backup', 'docker', dockerMock, env, (result, dir) => {
      assert.equal(result.status, 0, result.stderr);
      const capture = JSON.parse(readFileSync(join(dir, 'capture'), 'utf8'));
      assert.equal(capture.mode, mode);
      assert.equal(capture.cert, cert);
      assert.deepEqual([capture.host, capture.port, capture.user, capture.password, capture.database],
        ['database', '5432', 'user', 'password', 'cafeteria']);
      assert.deepEqual(capture.args.slice(-5),
        ['postgres:17-alpine', 'pg_dump', '--schema=public', '--no-owner', '--no-privileges']);
      if (cert) {
        assert.equal(capture.permissions, 0o600);
        assert.equal(capture.root, '/certs/ca.crt');
        assert.ok(capture.args.some(arg => arg.endsWith('target=/certs/ca.crt,readonly')));
        assert.equal(existsSync(capture.certPath), false, 'Temporary CA must be removed');
      }
      const output = parseEnv(readFileSync(join(dir, 'output'), 'utf8'));
      assert.equal(output[0][0], 'backup_path');
      assert.ok(output[0][1].startsWith(join(dir, 'backup-production-')));
      const dump = spawnSync('gzip', ['-cd', output[0][1]], { encoding: 'utf8' });
      assert.equal(dump.status, 0, dump.stderr);
      assert.equal(dump.stdout, '-- database dump\n');
    });
  });
}

for (const [name, env] of [
  ['pg_dump fails after partial output', { MOCK_STATUS: '1', MOCK_DUMP: 'partial dump' }],
  ['pg_dump returns empty output', { MOCK_DUMP: '' }],
]) {
  test(`backup fails closed when ${name}`, () => {
    runStep('Pre-Migration Backup', 'docker', dockerMock,
      { DB_SSL_CA: 'certificate', ...env }, (result, dir) => {
        assert.notEqual(result.status, 0);
        assert.equal(existsSync(join(dir, 'output')), false, 'Failed backup must not publish a path');
        const capture = JSON.parse(readFileSync(join(dir, 'capture'), 'utf8'));
        assert.equal(existsSync(capture.certPath), false, 'CA must be removed on failure');
      });
  });
}

test('workflow gates backup and artifact upload while preserving deployment without pending migrations', () => {
  const configured = "if: steps.env_cfg.outputs.configured == 'true'";
  const pending = `${configured} && steps.pending_migrations.outputs.has_pending == 'true'`;
  for (const name of ['Pre-Migration Backup', 'Upload Pre-Migration Backup Artifact']) {
    assert.ok(workflowStep(name).includes(pending));
  }
  for (const name of ['Check for pending TypeORM migrations', 'Run TypeORM Migrations (Production Safe)']) {
    const step = workflowStep(name);
    assert.ok(step.includes(`${configured}\n`));
    assert.match(step, /NODE_ENV: production/);
    assert.match(step, /TYPEORM_SYNCHRONIZE: 'false'/);
    assert.match(step, /DB_SSL: 'true'/);
  }
  assert.match(workflowStep('Check for pending TypeORM migrations'), /id: pending_migrations/);
  assert.match(workflowStep('Pre-Migration Backup'), /id: db_backup/);
  const upload = workflowStep('Upload Pre-Migration Backup Artifact');
  assert.ok(upload.includes('uses: actions/upload-artifact@v4'));
  assert.ok(upload.includes('name: db-backup-${{ steps.env_cfg.outputs.target }}-${{ github.run_id }}'));
  assert.ok(upload.includes('path: ${{ steps.db_backup.outputs.backup_path }}'));
  assert.match(upload, /retention-days: 30/);
  assert.match(upload, /if-no-files-found: error/);
  const hook = workflowStep('Trigger Render Deploy Hook');
  assert.ok(hook.includes(`${configured} && steps.env_cfg.outputs.has_hook == 'true'\n`));
  assert.ok(!hook.includes('pending_migrations'));
  const ordered = ['Check for pending TypeORM migrations', 'Pre-Migration Backup',
    'Upload Pre-Migration Backup Artifact', 'Run TypeORM Migrations (Production Safe)', 'Trigger Render Deploy Hook'];
  const positions = ordered.map(name => workflow.indexOf(`      - name: ${name}\n`));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
});
