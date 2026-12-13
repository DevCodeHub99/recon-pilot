const ALLOWED_FLIPKART_HOSTS = new Set([
  'api.flipkart.net',
  'sandbox-api.flipkart.net'
]);

interface ProxyRequestPayload {
  targetUrl?: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

/**
 * Production Serverless Proxy for Flipkart Seller APIs (Vercel / Web Standard).
 * Eliminates browser CORS blocks while enforcing a strict host allowlist
 * so it can never be abused as an open SSRF proxy.
 */
export async function POST(request: Request): Promise<Response> {
  let payload: ProxyRequestPayload;
  try {
    const raw = await request.json();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return Response.json({ error: 'Request body must be a JSON object' }, { status: 400 });
    }
    payload = raw as ProxyRequestPayload;
  } catch {
    return Response.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  try {
    const targetUrl = String(payload.targetUrl || '').trim();

    if (!targetUrl) {
      return Response.json({ error: 'Missing targetUrl' }, { status: 400 });
    }

    let parsed: URL;
    try {
      parsed = new URL(targetUrl);
    } catch {
      return Response.json({ error: 'Invalid targetUrl' }, { status: 400 });
    }

    if (parsed.protocol !== 'https:' || !ALLOWED_FLIPKART_HOSTS.has(parsed.hostname)) {
      return Response.json(
        {
          error: `Blocked host "${parsed.hostname}". Only api.flipkart.net and sandbox-api.flipkart.net are permitted.`
        },
        { status: 403 }
      );
    }

    const method = (payload.method || 'GET').toUpperCase();
    if (!['GET', 'POST', 'PUT', 'PATCH'].includes(method)) {
      return Response.json({ error: `Unsupported HTTP method: ${method}` }, { status: 405 });
    }

    const forwardHeaders: Record<string, string> = {
      Accept: 'application/json'
    };

    if (payload.headers && typeof payload.headers === 'object') {
      for (const [k, v] of Object.entries(payload.headers)) {
        const lower = k.toLowerCase();
        // Only forward safe API headers
        if (
          lower === 'authorization' ||
          lower === 'content-type' ||
          lower === 'accept' ||
          lower.startsWith('x-')
        ) {
          forwardHeaders[k] = String(v);
        }
      }
    }

    const upstream = await fetch(parsed.toString(), {
      method,
      headers: forwardHeaders,
      body: method !== 'GET' && payload.body ? payload.body : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(15000)
    });

    const responseText = await upstream.text();
    const contentType = upstream.headers.get('content-type') || 'application/json';

    return new Response(responseText, {
      status: upstream.status,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store'
      }
    });
  } catch (err: any) {
    return Response.json(
      { error: err?.message || 'Flipkart proxy request failed' },
      { status: 502 }
    );
  }
}
