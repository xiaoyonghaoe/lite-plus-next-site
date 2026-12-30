#!/usr/bin/env node
/**
 * Starts both the landing site dev server (5174) and the Demo SPA dev server (5175).
 * The landing site proxies /demo/* -> http://127.0.0.1:5175/demo/*.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

if (!fs.existsSync(path.join(rootDir, 'upstream-web', 'src', 'main.tsx'))) {
  console.log('[dev-portal] upstream-web missing; run `npm run sync` first.');
  process.exit(1);
}

const demoProc = spawn('npx', ['vite', '--config', 'demo-shell/vite.demo.config.ts'], {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env, VITE_BASE_PATH: '/demo/', VITE_DEMO_MODE: 'true' },
});

const siteProc = spawn('npx', ['vite', '--config', 'site/vite.site.config.ts'], {
  cwd: rootDir,
  stdio: 'inherit',
});

function shutdown() {
  demoProc.kill('SIGTERM');
  siteProc.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
