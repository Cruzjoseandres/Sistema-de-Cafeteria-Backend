import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const workflow = readFileSync(new URL('./deploy-migrate.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const step = workflow.split('      - name: Resolve target environment secrets')[1].split('      - name: Install & Build Backend')[0];
const script = step.split('        run: |\n')[1].split('\n').map(line => line.replace(/^          /, '')).join('\n');

for (const target of ['development', 'production']) {
  test(`${target} defaults to certificate verification and preserves multiline CA`, () => {
    const dir = mkdtempSync(join(tmpdir(), 'migration-tls-'));
    try {
      const prefix = target === 'production' ? 'PROD' : 'DEV';
      const ca = '-----BEGIN CERTIFICATE-----\ncertificate\n-----END CERTIFICATE-----';
      assert.ok(step.includes(`${prefix}_DB_SSL_CA: \u0024{{ secrets.${prefix}_DB_SSL_CA }}`));
      const result = spawnSync('sh', ['-c', script], {
        encoding: 'utf8',
        env: {
          PATH: process.env.PATH, TARGET: target,
          [`${prefix}_DB_HOST`]: 'database', [`${prefix}_DB_USERNAME`]: 'user',
          [`${prefix}_DB_PASSWORD`]: 'password', [`${prefix}_DB_NAME`]: 'cafeteria',
          [`${prefix}_DB_SSL_CA`]: ca,
          GITHUB_ENV: join(dir, 'env'), GITHUB_OUTPUT: join(dir, 'output'),
        },
      });
      assert.equal(result.status, 0, result.stderr);
      const env = readFileSync(join(dir, 'env'), 'utf8');
      assert.ok(env.includes('DB_SSL_REJECT_UNAUTHORIZED=true\n'));
      assert.ok(env.includes(`DB_SSL_CA<<EOF\n${ca}\nEOF\n`));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}
