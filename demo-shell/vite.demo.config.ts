import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import autoprefixer from 'autoprefixer';
import tailwindcss from 'tailwindcss';
import { defineConfig, type Plugin } from 'vite';
import upstreamTailwindConfig from '../upstream-web/tailwind.config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(__dirname, '..');
const upstreamWebDir = path.resolve(siteRoot, 'upstream-web');
const demoRuntimeDir = path.resolve(siteRoot, 'demo-runtime');
const upstreamMainPath = path.resolve(upstreamWebDir, 'src', 'main.tsx');

function injectDemoBootstrapPlugin(): Plugin {
  return {
    name: 'lite-plus-next-demo-bootstrap',
    enforce: 'pre',
    transform(code, id) {
      const cleanId = id.split('?')[0];
      if (cleanId === upstreamMainPath) {
        return {
          code: `import '@demo/auto-install';\n${code}`,
          map: null,
        };
      }
      return null;
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(
          /<title>.*?<\/title>/,
          '<title>Lite-Plus Next · 在线交互演示面板</title>',
        );
      },
    },
  };
}

export default defineConfig({
  root: upstreamWebDir,
  base: process.env.VITE_BASE_PATH || '/demo/',
  plugins: [injectDemoBootstrapPlugin(), react()],
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          ...upstreamTailwindConfig,
          content: [
            path.join(upstreamWebDir, 'index.html'),
            path.join(upstreamWebDir, 'src/**/*.{ts,tsx}'),
          ],
        }),
        autoprefixer(),
      ],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(upstreamWebDir, 'src'),
      '@demo': demoRuntimeDir,
    },
  },
  server: {
    port: 5175,
    host: '127.0.0.1',
    fs: {
      allow: [siteRoot, upstreamWebDir, demoRuntimeDir],
    },
  },
  build: {
    outDir: path.resolve(siteRoot, 'dist', 'demo'),
    emptyOutDir: true,
  },
});
