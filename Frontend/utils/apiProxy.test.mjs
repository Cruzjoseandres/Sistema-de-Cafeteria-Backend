import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTargetUrl,
  proxyApiRequest,
  resolveBackendBaseUrl,
  rewriteSetCookie,
} from './apiProxy.js';

test('resolveBackendBaseUrl validates http/https URLs', () => {
  assert.equal(resolveBackendBaseUrl(''), null);
  assert.equal(resolveBackendBaseUrl('/api'), null);
  assert.equal(resolveBackendBaseUrl('ftp://example.com'), null);
  assert.equal(
    resolveBackendBaseUrl(' https://backend.onrender.com/ ')?.origin,
    'https://backend.onrender.com',
  );
});

test('buildTargetUrl strips /api prefix and preserves query string and base path', () => {
  const base = resolveBackendBaseUrl('https://backend.onrender.com/');
  assert.equal(
    buildTargetUrl('https://cafeteria-8iw.pages.dev/api/reporte/dashboard-kpis?startDate=2026-01-01', base).toString(),
    'https://backend.onrender.com/reporte/dashboard-kpis?startDate=2026-01-01',
  );

  const nestedBase = resolveBackendBaseUrl('https://backend.onrender.com/v1/');
  assert.equal(
    buildTargetUrl('https://cafeteria-8iw.pages.dev/api/auth/login', nestedBase).toString(),
    'https://backend.onrender.com/v1/auth/login',
  );

  assert.equal(
    buildTargetUrl('https://cafeteria-8iw.pages.dev/api', base).toString(),
    'https://backend.onrender.com/',
  );
});

test('rewriteSetCookie binds cookies to same-origin first-party Lax', () => {
  const httpsCookie = rewriteSetCookie(
    'cafeteria_token=jwt123; Max-Age=28800; Domain=backend.onrender.com; Path=/; HttpOnly; Secure; SameSite=None',
    true,
  );
  assert.match(httpsCookie, /^cafeteria_token=jwt123/);
  assert.doesNotMatch(httpsCookie, /Domain=/i);
  assert.match(httpsCookie, /HttpOnly/i);
  assert.match(httpsCookie, /Secure/i);
  assert.match(httpsCookie, /SameSite=Lax/i);
  assert.doesNotMatch(httpsCookie, /SameSite=None/i);

  const httpCookie = rewriteSetCookie(
    'cafeteria_csrf=abc; Path=/; Secure; SameSite=None',
    false,
  );
  assert.doesNotMatch(httpCookie, /Secure/i);
  assert.match(httpCookie, /SameSite=Lax/i);
});

test('proxyApiRequest returns 503 when BACKEND_URL is missing', async () => {
  const request = new Request('https://cafeteria-8iw.pages.dev/api/auth/profile');
  const response = await proxyApiRequest({ request, env: {} });
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.match(body.message, /BACKEND_URL/);
});

test('proxyApiRequest forwards headers/body and rewrites multiple Set-Cookie headers', async () => {
  let capturedUrl = null;
  let capturedInit = null;

  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    const headers = new Headers({
      'content-type': 'application/json',
      'access-control-allow-origin': 'https://cafeteria-8iw.pages.dev',
    });
    headers.append(
      'set-cookie',
      'cafeteria_token=jwt.token.value; Max-Age=28800; Path=/; HttpOnly; Secure; SameSite=None',
    );
    headers.append(
      'set-cookie',
      'cafeteria_csrf=csrf123; Max-Age=28800; Path=/; Secure; SameSite=None',
    );
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  };

  const request = new Request('https://cafeteria-8iw.pages.dev/api/auth/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://cafeteria-8iw.pages.dev',
      'x-csrf-token': 'prev-csrf',
      'x-idempotency-key': 'idem-1',
      cookie: 'cafeteria_token=old',
      'cf-connecting-ip': '203.0.113.10',
    },
    body: JSON.stringify({ username: 'admin', password: 'secret' }),
  });

  const response = await proxyApiRequest(
    { request, env: { BACKEND_URL: 'https://api.cafeteria.example' } },
    mockFetch,
  );

  assert.equal(capturedUrl, 'https://api.cafeteria.example/auth/login');
  assert.equal(capturedInit.method, 'POST');
  assert.equal(capturedInit.redirect, 'manual');
  assert.equal(capturedInit.headers.get('origin'), null);
  assert.equal(capturedInit.headers.get('cf-connecting-ip'), null);
  assert.equal(capturedInit.headers.get('x-forwarded-for'), '203.0.113.10');
  assert.equal(capturedInit.headers.get('x-csrf-token'), 'prev-csrf');
  assert.equal(capturedInit.headers.get('x-idempotency-key'), 'idem-1');
  assert.equal(capturedInit.headers.get('cookie'), 'cafeteria_token=old');

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  const cookies = response.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.match(cookies[0], /cafeteria_token=jwt\.token\.value/);
  assert.match(cookies[0], /HttpOnly/);
  assert.match(cookies[0], /SameSite=Lax/);
  assert.match(cookies[1], /cafeteria_csrf=csrf123/);
  assert.match(cookies[1], /SameSite=Lax/);
  assert.deepEqual(await response.json(), { ok: true });
});

test('proxyApiRequest preserves 302 redirects and 204 responses without errors', async () => {
  const redirectFetch = async () =>
    new Response(null, {
      status: 302,
      headers: { location: 'https://res.cloudinary.com/demo/qr.png' },
    });

  const qrRes = await proxyApiRequest(
    {
      request: new Request('https://cafeteria-8iw.pages.dev/api/cuenta/qr?t=1'),
      env: { BACKEND_URL: 'https://api.cafeteria.example' },
    },
    redirectFetch,
  );
  assert.equal(qrRes.status, 302);
  assert.equal(qrRes.headers.get('location'), 'https://res.cloudinary.com/demo/qr.png');

  const noContentRes = await proxyApiRequest(
    {
      request: new Request('https://cafeteria-8iw.pages.dev/api/mesa/1', { method: 'DELETE' }),
      env: { BACKEND_URL: 'https://api.cafeteria.example' },
    },
    async () => new Response(null, { status: 204 }),
  );
  assert.equal(noContentRes.status, 204);
});

test('proxyApiRequest returns 502 on upstream network failure', async () => {
  const failingFetch = async () => {
    throw new TypeError('fetch failed');
  };
  const response = await proxyApiRequest(
    {
      request: new Request('https://cafeteria-8iw.pages.dev/api/public/productos'),
      env: { BACKEND_URL: 'https://api.cafeteria.example' },
    },
    failingFetch,
  );
  assert.equal(response.status, 502);
  const body = await response.json();
  assert.match(body.message, /No se pudo conectar/i);
});
