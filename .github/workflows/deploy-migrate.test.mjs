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
