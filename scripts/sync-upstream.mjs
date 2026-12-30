#!/usr/bin/env node
/**
 * Syncs upstream lite-plus-next/web into ./upstream-web so the official website
 * can bundle the real management SPA with the in-browser demo runtime.
 *
 * Usage:
 *   node scripts/sync-upstream.mjs               # Prefer sibling ../lite-plus-next/web, else remote
 *   node scripts/sync-upstream.mjs --remote      # Always fetch from GitHub
 *   UPSTREAM_REPO=owner/repo UPSTREAM_REF=main node scripts/sync-upstream.mjs --remote
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const targetDir = path.join(rootDir, 'upstream-web');

const args = new Set(process.argv.slice(2));
const forceRemote = args.has('--remote') || process.env.UPSTREAM_FORCE_REMOTE === '1';
const skipInstall = args.has('--no-install') || process.env.UPSTREAM_NO_INSTALL === '1';

const localSiblingRepo = path.resolve(
  process.env.UPSTREAM_LOCAL_DIR || path.join(rootDir, '..', 'lite-plus-next'),
);
const localSiblingWeb = path.join(localSiblingRepo, 'web');

const upstreamRepo = process.env.UPSTREAM_REPO || 'xiaoyonghaoe/lite-plus-next';
const upstreamRef = process.env.UPSTREAM_REF || 'main';

function run(cmd, cmdArgs, options = {}) {
  return execFileSync(cmd, cmdArgs, { stdio: 'inherit', ...options });
}

function tryCapture(cmd, cmdArgs, cwd) {
  try {
    return execFileSync(cmd, cmdArgs, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function copyFiltered(src, dest) {
  const ignored = new Set(['node_modules', 'dist', 'dist-demo', '.DS_Store']);
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyFiltered(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function cleanTargetPreservingNodeModules() {
  if (!fs.existsSync(targetDir)) return;
  for (const entry of fs.readdirSync(targetDir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    fs.rmSync(path.join(targetDir, entry.name), { recursive: true, force: true });
  }
}

function ensureUpstreamNodeModules(localWebDir) {
  const targetModules = path.join(targetDir, 'node_modules');
  if (fs.existsSync(targetModules)) return;

  if (localWebDir) {
    const localModules = path.join(localWebDir, 'node_modules');
    if (fs.existsSync(localModules)) {
      fs.symlinkSync(localModules, targetModules, 'dir');
      console.log(`[sync-upstream] Linked local node_modules from ${localModules}`);
      return;
    }
  }

  if (skipInstall) {
    console.log('[sync-upstream] Skipping npm install (--no-install)');
    return;
  }

  console.log('[sync-upstream] Installing upstream-web dependencies...');
  const hasLock = fs.existsSync(path.join(targetDir, 'package-lock.json'));
  if (hasLock) {
    try {
      run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: targetDir });
      return;
    } catch {
      console.warn('[sync-upstream] npm ci failed; falling back to npm install...');
    }
  }
  run('npm', ['install', '--no-audit', '--no-fund'], { cwd: targetDir });
}

function syncFromLocal() {
  console.log(`[sync-upstream] Syncing from local sibling repo: ${localSiblingWeb}`);
  cleanTargetPreservingNodeModules();
  copyFiltered(localSiblingWeb, targetDir);

  const commit = tryCapture('git', ['rev-parse', '--short', 'HEAD'], localSiblingRepo) || 'local';
  const branch = tryCapture('git', ['rev-parse', '--abbrev-ref', 'HEAD'], localSiblingRepo) || 'local';

  ensureUpstreamNodeModules(localSiblingWeb);

  fs.writeFileSync(
    path.join(targetDir, '.upstream-meta.json'),
    JSON.stringify(
      {
        source: 'local',
        repoPath: localSiblingRepo,
        branch,
        commit,
        syncedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  console.log(`[sync-upstream] Local sync complete (branch=${branch}, commit=${commit}).`);
}

async function fetchViaTarball(tmpDir, token) {
  const archiveUrl = `https://api.github.com/repos/${upstreamRepo}/tarball/${encodeURIComponent(upstreamRef)}`;
  const fallbackUrl = `https://codeload.github.com/${upstreamRepo}/tar.gz/${encodeURIComponent(upstreamRef)}`;
  const headers = { 'User-Agent': 'lite-plus-next-site-sync' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res = await fetch(token ? archiveUrl : fallbackUrl, { headers, redirect: 'follow' });
  if (!res.ok && !token) {
    res = await fetch(archiveUrl, { headers, redirect: 'follow' });
  }
  if (!res.ok) {
    throw new Error(`Tarball download failed: HTTP ${res.status} ${res.statusText}`);
  }

  const tgzPath = path.join(tmpDir, 'upstream.tar.gz');
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(tgzPath, buf);

  const extractDir = path.join(tmpDir, 'extracted');
  fs.mkdirSync(extractDir, { recursive: true });
  run('tar', ['-xzf', tgzPath, '-C', extractDir]);

  const topEntries = fs.readdirSync(extractDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const topDir = topEntries[0] ? path.join(extractDir, topEntries[0].name) : extractDir;
  return { repoRoot: topDir, commit: upstreamRef };
}

async function syncFromRemote() {
  // Never reuse repo-scoped GITHUB_TOKEN for cloning a different public repo; only honor explicit UPSTREAM_TOKEN.
  const token = (process.env.UPSTREAM_TOKEN || '').trim();
  const repoUrl = upstreamRepo.startsWith('http')
    ? upstreamRepo
    : token
      ? `https://x-access-token:${token}@github.com/${upstreamRepo}.git`
      : `https://github.com/${upstreamRepo}.git`;
  const safeDisplayUrl = upstreamRepo.startsWith('http')
    ? upstreamRepo
    : `https://github.com/${upstreamRepo}.git`;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lite-plus-next-sync-'));
  console.log(`[sync-upstream] Fetching ${safeDisplayUrl} (ref=${upstreamRef})...`);

  try {
    let repoRoot = path.join(tmpDir, 'repo');
    let commit = upstreamRef;

    try {
      run('git', [
        'clone',
        '--depth',
        '1',
        '--single-branch',
        '--branch',
        upstreamRef,
        repoUrl,
        repoRoot,
      ]);
      commit = tryCapture('git', ['rev-parse', '--short', 'HEAD'], repoRoot) || upstreamRef;
    } catch (gitErr) {
      console.warn(
        `[sync-upstream] git clone failed (${gitErr instanceof Error ? gitErr.message : String(gitErr)}), falling back to GitHub tarball download...`,
      );
      const fetched = await fetchViaTarball(tmpDir, token);
      repoRoot = fetched.repoRoot;
      commit = fetched.commit;
    }

    const remoteWeb = path.join(repoRoot, 'web');
    if (!fs.existsSync(remoteWeb)) {
      throw new Error(`web/ directory not found in ${safeDisplayUrl}@${upstreamRef}`);
    }

    cleanTargetPreservingNodeModules();
    copyFiltered(remoteWeb, targetDir);
    ensureUpstreamNodeModules(null);

    fs.writeFileSync(
      path.join(targetDir, '.upstream-meta.json'),
      JSON.stringify(
        {
          source: 'remote',
          repo: upstreamRepo,
          ref: upstreamRef,
          commit,
          syncedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
    );
    console.log(`[sync-upstream] Remote sync complete (${upstreamRepo}@${commit}).`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (!forceRemote && fs.existsSync(localSiblingWeb)) {
  syncFromLocal();
} else {
  await syncFromRemote();
}
