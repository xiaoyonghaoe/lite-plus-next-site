import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(__dirname, '..');

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(siteRoot, 'upstream-web', 'src'),
      '@demo': path.resolve(siteRoot, 'demo-runtime'),
    },
  },
  test: {
    root: siteRoot,
    include: ['demo-runtime/**/*.test.ts'],
    environment: 'node',
  },
});
