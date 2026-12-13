import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../api/flipkart-proxy';

function makeProxyRequest(body: unknown): Request {
  return new Request('https://reconpilot.local/api/flipkart-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

describe('api/flipkart-proxy SSRF & request guardrails', () => {
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    mock.restoreAll();
  });

  it('forwards allowed https://api.flipkart.net requests with only safe headers', async () => {
    const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      });
    }) as typeof fetch;

    const res = await POST(
      makeProxyRequest({
        targetUrl: 'https://api.flipkart.net/sellers/v3/shipments/filter/',
        method: 'post',
        headers: {
          Authorization: 'Bearer secret-token',
          'Content-Type': 'application/json',
          'X-Seller-Id': 'seller-123',
          Cookie: 'session=evil',
          Host: 'internal.local'
        },
        body: JSON.stringify({ filter: { type: 'postDispatch' } })
      })
    );

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await res.json(), { ok: true });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.flipkart.net/sellers/v3/shipments/filter/');
    assert.equal(calls[0].init?.method, 'POST');
    assert.deepEqual(calls[0].init?.headers, {
      Accept: 'application/json',
      Authorization: 'Bearer secret-token',
      'Content-Type': 'application/json',
      'X-Seller-Id': 'seller-123'
    });
  });

  it('allows https://sandbox-api.flipkart.net GET requests and omits body', async () => {
    const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return new Response('{"access_token":"tok"}', {
        status: 200,
        headers: { 'content-type': 'application/json' }
      });
    }) as typeof fetch;

    const res = await POST(
      makeProxyRequest({
        targetUrl:
          'https://sandbox-api.flipkart.net/oauth-service/oauth/token?grant_type=client_credentials',
        method: 'GET',
        body: '{"ignored":true}'
      })
    );

    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { access_token: 'tok' });
    assert.equal(calls[0].init?.method, 'GET');
    assert.equal(calls[0].init?.body, undefined);
  });

  for (const targetUrl of [
    'http://api.flipkart.net/sellers/v2/settlements',
    'http://sandbox-api.flipkart.net/oauth-service/oauth/token',
    'https://169.254.169.254/latest/meta-data/',
    'https://127.0.0.1:8080/admin',
    'https://localhost/internal',
    'https://evil.com/steal',
    'https://api.flipkart.net.evil.com/phish',
    'https://not-api.flipkart.net/v1',
    'file:///etc/passwd'
  ]) {
    it(`blocks disallowed SSRF host or non-HTTPS protocol with 403: ${targetUrl}`, async () => {
      let called = false;
      globalThis.fetch = (async () => {
        called = true;
        return new Response('should not happen');
      }) as typeof fetch;

      const res = await POST(makeProxyRequest({ targetUrl, method: 'GET' }));
      assert.equal(res.status, 403);
      const data = (await res.json()) as { error: string };
      assert.match(data.error, /Blocked host/);
      assert.equal(called, false);
    });
  }

  it('returns 400 when targetUrl is missing or malformed', async () => {
    let called = false;
    globalThis.fetch = (async () => {
      called = true;
      return new Response('should not happen');
    }) as typeof fetch;

    const missingRes = await POST(makeProxyRequest({ method: 'GET' }));
    assert.equal(missingRes.status, 400);
    assert.deepEqual(await missingRes.json(), { error: 'Missing targetUrl' });

    const invalidRes = await POST(makeProxyRequest({ targetUrl: 'not a url' }));
    assert.equal(invalidRes.status, 400);
    assert.deepEqual(await invalidRes.json(), { error: 'Invalid targetUrl' });
    assert.equal(called, false);
  });

  it('returns 405 for unsupported HTTP methods', async () => {
    let called = false;
    globalThis.fetch = (async () => {
      called = true;
      return new Response('should not happen');
    }) as typeof fetch;

    const res = await POST(
      makeProxyRequest({
        targetUrl: 'https://api.flipkart.net/sellers/v2/settlements',
        method: 'DELETE'
      })
    );

    assert.equal(res.status, 405);
    assert.deepEqual(await res.json(), { error: 'Unsupported HTTP method: DELETE' });
    assert.equal(called, false);
  });

  it('returns 502 when upstream fetch rejects and 400 when request JSON is malformed', async () => {
    globalThis.fetch = (async () => {
      throw new Error('Upstream timeout');
    }) as typeof fetch;

    const upstreamErrRes = await POST(
      makeProxyRequest({
        targetUrl: 'https://api.flipkart.net/sellers/v2/settlements',
        method: 'GET'
      })
    );
    assert.equal(upstreamErrRes.status, 502);
    assert.deepEqual(await upstreamErrRes.json(), { error: 'Upstream timeout' });

    const badJsonRes = await POST(makeProxyRequest('{not-json'));
    assert.equal(badJsonRes.status, 400);
    assert.deepEqual(await badJsonRes.json(), { error: 'Invalid JSON request body' });
  });
});
