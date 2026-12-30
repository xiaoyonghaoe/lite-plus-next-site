#!/usr/bin/env node
/**
 * Lightweight static preview server for dist/ with exact /demo/* SPA fallback,
 * mirroring Cloudflare Pages / Netlify production routing behavior.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${host}:${port}`);
  let pathname = decodeURIComponent(url.pathname);

  if (pathname === '/demo') {
    res.writeHead(301, { Location: '/demo/' });
    res.end();
    return;
  }

  const candidate = path.normalize(path.join(distDir, pathname));
  if (!candidate.startsWith(distDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    serveFile(res, candidate);
    return;
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    const idx = path.join(candidate, 'index.html');
    if (fs.existsSync(idx)) {
      serveFile(res, idx);
      return;
    }
  }

  // SPA fallback: /demo/* -> dist/demo/index.html, others -> dist/index.html
  if (pathname.startsWith('/demo/')) {
    serveFile(res, path.join(distDir, 'demo', 'index.html'));
    return;
  }
  serveFile(res, path.join(distDir, 'index.html'));
});

server.listen(port, host, () => {
  console.log(`[preview-portal] Serving dist/ at http://${host}:${port}/ (Demo at /demo/)`);
});
