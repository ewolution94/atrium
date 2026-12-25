// Production server: serves the built SPA from ../dist, the API (api.mjs) and the Census
// forwarder, and puts Dashboard's language and theme into the page (#ewo-config, wall.mjs). No
// dependencies.
//
//   PORT=8080 HOST=0.0.0.0 node server/server.mjs
//
// The environment variables are in the README (and readConfig() in api.mjs).

import http from 'node:http';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { stat, readFile } from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createApi, readConfig } from './api.mjs';
import { createCensus } from './census.mjs';
import { createFeedback } from './feedback.mjs';

const portFlag = process.argv.indexOf('--port');
const PORT = Number(portFlag > -1 ? process.argv[portFlag + 1] : (process.env.PORT ?? 8080));
const HOST = process.env.HOST ?? '0.0.0.0';
const DIST = path.resolve(fileURLToPath(new URL('../dist', import.meta.url)));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt']);

// The build writes the pre-paint script (public/boot.js) into the page; the policy allows it by its hash.
const built = path.join(DIST, 'index.html');
const inline = [...(existsSync(built) ? readFileSync(built, 'utf8') : '').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
  ([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
);

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-opener-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'content-security-policy': [
    "default-src 'self'",
    `script-src 'self' ${inline.join(' ')}`,
    // Svelte writes style="" attributes for per-tile values; the shared elements use
    // constructable stylesheets, which 'self' already allows.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; '),
};

const config = readConfig(process.env);
const api = createApi(config);
const census = createCensus({ target: config.census, site: 'atrium' });
// The feedback button's script and its reports, relayed to Dashboard (server/feedback.mjs).
const feedback = createFeedback({ target: config.dashboard, site: 'atrium' });
if ((config.auth.team || config.auth.aud) && (config.auth.secret?.length ?? 0) < 32) {
  console.warn('Sign-in stays off: ATRIUM_SESSION_SECRET must be at least 32 characters.');
}
const compressed = new Map();

// The page carries the family's values (never part of /healthz), so its bodies are kept for the
// current values only. Until Dashboard answers, and whenever it's down, the built-in ones: the page
// as it ships.
let pages = { etag: '', bodies: new Map() };
async function page(entry, encoding) {
  if (pages.etag !== api.etag()) pages = { etag: api.etag(), bodies: new Map() };
  const key = `${entry.mtime.getTime()}:${encoding ?? 'identity'}`;
  let body = pages.bodies.get(key);
  if (!body) {
    const raw = Buffer.from(api.inject(await readFile(entry.file, 'utf8')));
    body = encoding === 'br' ? zlib.brotliCompressSync(raw) : encoding === 'gzip' ? zlib.gzipSync(raw) : raw;
    pages.bodies.set(key, body);
  }
  return body;
}

async function resolveFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const file = path.join(DIST, path.normalize(decoded));
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return null;
  try {
    const info = await stat(file);
    if (info.isFile()) return { file, size: info.size, mtime: info.mtime };
  } catch {}
  return null;
}

async function serveStatic(req, res) {
  const { pathname } = new URL(req.url, 'http://localhost');
  let entry = await resolveFile(pathname);
  // Anything without a file extension is an app route (/, /clinch …). A missing file with an
  // extension stays a 404, so an old /assets/ name after a deploy never gets the HTML.
  if (!entry && !path.extname(pathname)) entry = await resolveFile('/index.html');
  if (!entry) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    return;
  }

  const ext = path.extname(entry.file);
  const headers = {
    'content-type': MIME[ext] ?? 'application/octet-stream',
    'cache-control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'last-modified': entry.mtime.toUTCString(),
  };

  const accept = req.headers['accept-encoding'] ?? '';
  const encoding = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null;

  // The page carries Dashboard's values (#ewo-config, a data block the CSP allows).
  if (entry.file === path.join(DIST, 'index.html')) {
    const body = await page(entry, encoding);
    res.writeHead(200, { ...headers, 'content-length': body.length, vary: 'accept-encoding', ...(encoding && { 'content-encoding': encoding }) });
    res.end(req.method === 'HEAD' ? undefined : body);
    return;
  }

  if (encoding && COMPRESSIBLE.has(ext) && entry.size < 8 * 1024 * 1024) {
    const key = `${entry.file}:${entry.mtime.getTime()}:${encoding}`;
    let body = compressed.get(key);
    if (!body) {
      const raw = await readFile(entry.file);
      body = encoding === 'br' ? zlib.brotliCompressSync(raw) : zlib.gzipSync(raw);
      compressed.set(key, body);
    }
    res.writeHead(200, { ...headers, 'content-encoding': encoding, 'content-length': body.length, vary: 'accept-encoding' });
    res.end(req.method === 'HEAD' ? undefined : body);
    return;
  }

  res.writeHead(200, { ...headers, 'content-length': entry.size });
  if (req.method === 'HEAD') return res.end();
  createReadStream(entry.file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  // A tile whose load never ends shows its last value for good, and nothing on the page can tell.
  // 503 is what Docker and Pulse can tell (neither restarts anything).
  if (req.url === '/healthz') {
    const ok = api.healthy();
    return res.writeHead(ok ? 200 : 503, { 'content-type': 'text/plain' }).end(ok ? 'ok' : 'a tile is stuck');
  }

  for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);

  try {
    if (await census(req, res)) return;
    if (await feedback(req, res)) return;
    if (await api(req, res)) return;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end();
      return;
    }
    await serveStatic(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500).end('Internal error');
    else res.destroy();
  }
});

// Docker stops containers with SIGTERM, which Node ignores as PID 1 unless handled; without
// this, every Watchtower update waits out the 10 s grace period and then kills us.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
    setTimeout(() => process.exit(0), 2000).unref();
  });
}

server.listen(PORT, HOST, () => {
  console.log(`Atrium listening on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
});
