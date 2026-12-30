import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import autoprefixer from 'autoprefixer';
import tailwindcss from 'tailwindcss';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(__dirname, '..');

export default defineConfig({
  root: __dirname,
  base: '/',
  plugins: [react()],
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          darkMode: 'class',
          content: [
            path.join(__dirname, 'index.html'),
            path.join(__dirname, 'src/**/*.{ts,tsx}'),
          ],
          theme: {
            extend: {
              fontFamily: {
                sans: [
                  'Inter',
                  '-apple-system',
                  'BlinkMacSystemFont',
                  '"Segoe UI"',
                  '"PingFang SC"',
                  '"Hiragino Sans GB"',
                  '"Microsoft YaHei"',
                  'sans-serif',
                ],
                mono: [
                  '"JetBrains Mono"',
                  'ui-monospace',
                  'SFMono-Regular',
                  'Menlo',
                  'Monaco',
                  'Consolas',
                  'monospace',
                ],
              },
            },
          },
          plugins: [],
        }),
        autoprefixer(),
      ],
    },
  },
  server: {
    port: 5174,
    host: '127.0.0.1',
    proxy: {
      '/demo': {
        target: 'http://127.0.0.1:5175',
        changeOrigin: true,
        ws: true,
      },
    },
  },
  build: {
    outDir: path.resolve(siteRoot, 'dist'),
    emptyOutDir: false,
  },
});
