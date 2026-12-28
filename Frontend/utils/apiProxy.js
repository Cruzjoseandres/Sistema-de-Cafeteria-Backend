const HOP_BY_HOP_REQUEST_HEADERS = [
  'host',
  'origin',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'cf-worker',
  'cdn-loop',
];

const STRIPPED_RESPONSE_HEADERS = [
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'access-control-allow-origin',
  'access-control-allow-credentials',
  'access-control-allow-headers',
  'access-control-allow-methods',
  'access-control-expose-headers',
];

const NO_BODY_STATUSES = new Set([101, 204, 205, 304]);

export function resolveBackendBaseUrl(rawBackendUrl) {
  const trimmed = String(rawBackendUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildTargetUrl(requestUrl, backendBaseUrl) {
  const incoming = new URL(requestUrl);
  const strippedPath = incoming.pathname.replace(/^\/api(?=\/|$)/, '') || '/';
  const normalizedBasePath = backendBaseUrl.pathname.replace(/\/+$/, '');
  const normalizedApiPath = strippedPath.startsWith('/') ? strippedPath : `/${strippedPath}`;

  const target = new URL(backendBaseUrl.origin);
  target.pathname = `${normalizedBasePath}${normalizedApiPath}` || '/';
  target.search = incoming.search;
  return target;
}

export function rewriteSetCookie(cookieHeader, isHttps) {
  let rewritten = String(cookieHeader || '')
    // Vincular la cookie exclusivamente al host actual (first-party)
    .replace(/;\s*Domain=[^;]*/gi, '')
    // Como el proxy es same-origin, SameSite=Lax evita bloqueos ITP de Safari iOS
    .replace(/;\s*SameSite=None\b/gi, '; SameSite=Lax');

  if (!isHttps) {
    rewritten = rewritten.replace(/;\s*Secure\b/gi, '');
  }

  return rewritten.trim();
}

function extractSetCookies(headers) {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

function jsonError(status, message) {
  return new Response(JSON.stringify({ message }), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

export async function proxyApiRequest(context, fetchImpl = fetch) {
  const { request, env } = context;
  const backendBaseUrl = resolveBackendBaseUrl(env?.BACKEND_URL);

  if (!backendBaseUrl) {
    return jsonError(503, 'Proxy del backend no configurado (falta BACKEND_URL).');
  }

  const incomingUrl = new URL(request.url);
  const targetUrl = buildTargetUrl(request.url, backendBaseUrl);

  const forwardHeaders = new Headers(request.headers);
  const clientIp = request.headers.get('cf-connecting-ip');
  for (const header of HOP_BY_HOP_REQUEST_HEADERS) {
    forwardHeaders.delete(header);
  }
  if (clientIp) {
    const existingForwarded = forwardHeaders.get('x-forwarded-for');
    forwardHeaders.set(
      'x-forwarded-for',
      existingForwarded ? `${existingForwarded}, ${clientIp}` : clientIp,
    );
  }

  const method = (request.method || 'GET').toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  let upstreamResponse;
  try {
    upstreamResponse = await fetchImpl(targetUrl.toString(), {
      method,
      headers: forwardHeaders,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });
  } catch {
    return jsonError(502, 'No se pudo conectar con el servidor backend.');
  }

  const responseHeaders = new Headers(upstreamResponse.headers);
  for (const header of STRIPPED_RESPONSE_HEADERS) {
    responseHeaders.delete(header);
  }

  const isHttps = incomingUrl.protocol === 'https:';
  const setCookies = extractSetCookies(upstreamResponse.headers);
  if (setCookies.length > 0) {
    responseHeaders.delete('set-cookie');
    for (const cookie of setCookies) {
      responseHeaders.append('set-cookie', rewriteSetCookie(cookie, isHttps));
    }
  }

  const body = NO_BODY_STATUSES.has(upstreamResponse.status)
    ? null
    : upstreamResponse.body;

  return new Response(body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}
