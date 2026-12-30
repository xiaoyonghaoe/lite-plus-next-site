#!/usr/bin/env node
/**
 * Unified production build:
 *   1. Ensure upstream-web/ is synced
 *   2. Build official Chinese landing site -> dist/
 *   3. Build operable Demo panel (upstream-web + demo-runtime) -> dist/demo/
 *   4. Write Cloudflare Pages / Netlify SPA fallback rules (_redirects & 404.html)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const upstreamDir = path.join(rootDir, 'upstream-web');
const distDir = path.join(rootDir, 'dist');
const demoDistDir = path.join(distDir, 'demo');

function run(cmd, cmdArgs, extraEnv = {}) {
  execFileSync(cmd, cmdArgs, {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
}

if (!fs.existsSync(path.join(upstreamDir, 'src', 'main.tsx'))) {
  console.log('[build-portal] upstream-web missing; running sync first...');
  run('node', ['scripts/sync-upstream.mjs']);
}

fs.rmSync(distDir, { recursive: true, force: true });

console.log('[build-portal] Step 1/3: Building official landing site -> dist/');
run('npx', ['vite', 'build', '--config', 'site/vite.site.config.ts']);

console.log('[build-portal] Step 2/3: Building interactive Demo panel -> dist/demo/');
run('npx', ['vite', 'build', '--config', 'demo-shell/vite.demo.config.ts'], {
  VITE_BASE_PATH: '/demo/',
  VITE_DEMO_MODE: 'true',
});

console.log('[build-portal] Step 3/3: Writing SPA fallback routing rules...');
const redirects = [
  '# Demo SPA client-side routes',
  '/demo /demo/ 301',
  '/demo/* /demo/index.html 200',
  '# Official landing site fallback',
  '/* /index.html 200',
  '',
].join('\n');
fs.writeFileSync(path.join(distDir, '_redirects'), redirects);

if (!fs.existsSync(path.join(demoDistDir, 'index.html'))) {
  throw new Error('Demo build output missing: dist/demo/index.html');
}

// GitHub Pages fallback helper for /demo/* deep links
fs.copyFileSync(path.join(demoDistDir, 'index.html'), path.join(demoDistDir, '404.html'));

console.log('[build-portal] Build completed cleanly -> dist/ (site) + dist/demo/ (panel demo)');
