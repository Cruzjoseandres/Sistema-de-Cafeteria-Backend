import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import axios from 'axios';

// Evaluate the production client with isolated browser/session dependencies.
// Real Axios still runs the request and response interceptors; only transport is replaced.
function createClient() {
    const source = readFileSync(new URL('./apiClient.js', import.meta.url), 'utf8')
        .replace(/^import .*;\r?\n/gm, '')
        .replace('export default apiClient;', 'apiClient;');
    const location = { pathname: '/pedido/42', href: '/pedido/42' };
    let removedTokens = 0;
    const client = runInNewContext(source, {
        axios,
        API_URL: 'https://cafeteria.test',
        getCsrfToken: () => null,
        removeAccessToken: () => { removedTokens += 1; },
        window: { location },
        console: { error: () => {} },
    });
    return { client, location, removedTokens: () => removedTokens };
}

for (const status of [503, 401]) {
    test(`protected route ${status} rejects and ${status === 503 ? 'preserves' : 'clears'} the session`, async () => {
        const { client, location, removedTokens } = createClient();
        const error = new Error(`HTTP ${status}`);
        client.defaults.adapter = async (config) => {
            error.config = config;
            error.response = { status, data: { message: `HTTP ${status}` }, config };
            throw error;
        };

        await assert.rejects(client.get('/pedido/42'), (rejection) => {
            assert.equal(rejection, error);
            assert.equal(rejection.response.status, status);
            return true;
        });

        assert.equal(removedTokens(), status === 401 ? 1 : 0);
        assert.equal(location.href, status === 401 ? '/login' : '/pedido/42');
    });
}
