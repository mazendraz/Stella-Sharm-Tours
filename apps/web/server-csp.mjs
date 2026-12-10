// Hash-based Content-Security-Policy for static pages (audit 2026-12 PERF-02).
//
// Public pages are static (ISR), so one cached HTML serves every visitor and
// cannot carry a per-request nonce. This server runs Next on an internal port
// and, for each HTML response, allows exactly the inline scripts Next itself
// writes, by their SHA-256 hash. An inline script is hashed only if it is a
// pure data push: `self.__next_f.push(<JSON>)` (React server payload) or
// `(self.__next_s=self.__next_s||[]).push(<JSON>)` (next/script loader); a
// JSON literal cannot run code. Anything else (for example an injected
// <script>) gets no hash and the browser refuses it, as it would without the
// nonce before. No 'unsafe-inline' and no 'unsafe-eval' for scripts.
//
// The policy itself is built by the middleware (apps/web/src/middleware.ts)
// and handed over in the internal X-Stella-CSP header, with the placeholder
// below where the hashes go. HTML without that header (pages outside the
// middleware, e.g. a 404 under /_next) gets the strict fallback policy.
//
// Usage: node server-csp.mjs <command> [args...]
//   production image: node server-csp.mjs node server.js
//   local/CI:         node server-csp.mjs next start
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import http from 'node:http';

export const HASH_PLACEHOLDER = "'stella-script-hashes'";
export const FALLBACK_CSP = `default-src 'self'; script-src 'self' ${HASH_PLACEHOLDER}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`;
const executableTypes = new Set([
  '',
  'text/javascript',
  'application/javascript',
  'module',
]);
const pushCall =
  /^(?:\(self\.__next_([fs])=self\.__next_\1\|\|\[\]\)|self\.__next_([fs]))\.push\(([\s\S]*)\);?$/;

/** True when an inline script is one of Next's data-only pushes. */
export function isDataPush(code) {
  const match = pushCall.exec(code.trim());
  if (!match) return false;
  try {
    return Array.isArray(JSON.parse(match[3]));
  } catch {
    return false;
  }
}

/**
 * The CSP hash sources for the allowed inline scripts of one HTML page.
 * @param {string} html
 * @param {(snippet: string) => void} [warn]
 */
export function inlineScriptHashes(html, warn = () => {}) {
  const hashes = new Set();
  for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1] ?? '';
    if (/\ssrc\s*=/i.test(attrs)) continue;
    const type = /\stype\s*=\s*["']?([^"'\s>]*)/i.exec(attrs)?.[1] ?? '';
    if (!executableTypes.has(type.toLowerCase())) continue; // data blocks (JSON-LD)
    const code = m[2];
    if (!code.trim()) continue;
    if (!isDataPush(code)) {
      warn(code.slice(0, 80));
      continue;
    }
    hashes.add(
      "'sha256-" +
        createHash('sha256').update(code, 'utf8').digest('base64') +
        "'",
    );
  }
  return [...hashes];
}

export function policyFor(base, hashes) {
  const policy = base || FALLBACK_CSP;
  return policy.includes(HASH_PLACEHOLDER)
    ? policy.replace(HASH_PLACEHOLDER, hashes.join(' '))
    : policy;
}

/**
 * Hash lists of pages already scanned, by the page's own SHA-256. A cached
 * (static) page is byte-identical on every request, so after the first scan
 * it costs one checksum instead of a regex pass over the whole HTML. Any
 * change to the page (new build, new content) is a new key. At most `size`
 * pages are kept (least recently used dropped).
 */
export function createHashMemo(size = 512) {
  const entries = new Map();
  let hits = 0,
    misses = 0;
  return {
    get stats() {
      return { hits, misses, size: entries.size };
    },
    hashesFor(body, warn) {
      const key = createHash('sha256').update(body).digest('base64');
      const found = entries.get(key);
      if (found) {
        hits++;
        entries.delete(key);
        entries.set(key, found);
        return found;
      }
      misses++;
      const hashes = inlineScriptHashes(body.toString('utf8'), warn);
      entries.set(key, hashes);
      if (entries.size > size) entries.delete(entries.keys().next().value);
      return hashes;
    },
  };
}

/**
 * A page navigation must always get its body: a 304 has none, so its CSP
 * could not carry the page's hashes, and browsers replace the stored page's
 * headers with the 304's (Next's closed default policy). That broke every
 * revisited page in CI. Document requests therefore go upstream without
 * If-None-Match / If-Modified-Since; images and other files keep them.
 */
export function upstreamHeaders(headers) {
  const accept = String(headers.accept ?? '');
  const document =
    !headers.rsc &&
    (headers['sec-fetch-dest'] === 'document' || accept.includes('text/html'));
  if (!document) return headers;
  const copy = { ...headers };
  delete copy['if-none-match'];
  delete copy['if-modified-since'];
  return copy;
}

export function createCspProxy(target, log = console, memo = createHashMemo()) {
  const warned = new Set();
  const warn = (snippet) => {
    if (warned.size < 50 && !warned.has(snippet)) {
      warned.add(snippet);
      log.warn?.(`CSP: inline script not allowed (no hash): ${snippet}`);
    }
  };
  return http.createServer((req, res) => {
    const upstream = http.request(
      {
        ...target,
        method: req.method,
        path: req.url,
        headers: upstreamHeaders(req.headers),
      },
      (up) => {
        const headers = { ...up.headers };
        const base = headers['x-stella-csp'];
        delete headers['x-stella-csp'];
        const html = String(headers['content-type'] ?? '').startsWith(
          'text/html',
        );
        if (!html) {
          res.writeHead(up.statusCode ?? 502, headers);
          up.pipe(res);
          return;
        }
        const chunks = [];
        up.on('data', (c) => chunks.push(c));
        up.on('error', () => res.destroy());
        up.on('end', () => {
          const body = Buffer.concat(chunks);
          // Encoded bodies cannot be inspected: allow no inline script.
          const hashes =
            headers['content-encoding'] || req.method === 'HEAD'
              ? []
              : memo.hashesFor(body, warn);
          headers['content-security-policy'] = policyFor(
            Array.isArray(base) ? base[0] : base,
            hashes,
          );
          delete headers['transfer-encoding'];
          if (req.method !== 'HEAD')
            headers['content-length'] = String(body.length);
          res.writeHead(up.statusCode ?? 502, headers);
          res.end(req.method === 'HEAD' ? undefined : body);
        });
      },
    );
    upstream.on('error', () => {
      if (!res.headersSent)
        res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end('Bad gateway');
    });
    req.pipe(upstream);
  });
}

// Run as a program (not when imported by the tests).
if (import.meta.url === `file://${process.argv[1]}`) {
  const [command, ...args] = process.argv.slice(2);
  if (!command)
    throw new Error('Usage: node server-csp.mjs <command> [args...]');
  const port = Number(process.env.PORT ?? 3000);
  const hostname = process.env.HOSTNAME ?? '127.0.0.1';
  const internal = Number(process.env.NEXT_INTERNAL_PORT ?? port + 109);
  const child = spawn(
    command,
    command === 'next'
      ? [...args, '--hostname', '127.0.0.1', '--port', String(internal)]
      : args,
    {
      stdio: 'inherit',
      env: { ...process.env, PORT: String(internal), HOSTNAME: '127.0.0.1' },
    },
  );
  const server = createCspProxy({ host: '127.0.0.1', port: internal });
  server.keepAliveTimeout = 65_000;
  server.listen(port, hostname);
  child.on('exit', (code) => {
    server.close();
    process.exit(code ?? 1);
  });
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => child.kill(signal));
}
