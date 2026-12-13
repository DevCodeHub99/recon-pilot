import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const ALLOWED_FLIPKART_HOSTS = new Set([
  'api.flipkart.net',
  'sandbox-api.flipkart.net'
]);

function flipkartDevProxyPlugin(): Plugin {
  return {
    name: 'flipkart-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/flipkart-proxy', async (req, res, next) => {
        if (req.method !== 'POST') {
          return next();
        }
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          let payload: any;
          try {
            payload = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
          } catch {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Invalid JSON request body' }));
            return;
          }
          if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Request body must be a JSON object' }));
            return;
          }

          let parsed: URL;
          try {
            parsed = new URL(String(payload.targetUrl || '').trim());
          } catch {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Invalid targetUrl' }));
            return;
          }

          if (parsed.protocol !== 'https:' || !ALLOWED_FLIPKART_HOSTS.has(parsed.hostname)) {
            res.statusCode = 403;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: `Blocked host "${parsed.hostname}". Only api.flipkart.net and sandbox-api.flipkart.net are permitted.`
              })
            );
            return;
          }

          const method = String(payload.method || 'GET').toUpperCase();
          if (!['GET', 'POST', 'PUT', 'PATCH'].includes(method)) {
            res.statusCode = 405;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: `Unsupported HTTP method: ${method}` }));
            return;
          }

          const forwardHeaders: Record<string, string> = { Accept: 'application/json' };
          if (payload.headers && typeof payload.headers === 'object') {
            for (const [k, v] of Object.entries(payload.headers)) {
              const lower = k.toLowerCase();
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
            body: method !== 'GET' && payload.body ? String(payload.body) : undefined,
            redirect: 'manual',
            signal: AbortSignal.timeout(15000)
          });

          const text = await upstream.text();
          res.statusCode = upstream.status;
          res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(text);
        } catch (err: any) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err?.message || 'Dev proxy request failed' }));
        }
      });
    }
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), flipkartDevProxyPlugin()],
  server: {
    port: 3000,
    open: false
  }
});
