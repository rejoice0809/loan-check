import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { pages } from './pages.config.ts';
import { partialsPlugin } from './src/partials.ts';

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: '/',
  plugins: [partialsPlugin()],
  build: {
    rollupOptions: {
      // 404.html은 검색·sitemap 대상이 아니라 pages 목록 밖에서 따로 넣음
      input: {
        ...Object.fromEntries(pages.map((p) => [p.name, resolve(root, p.file)])),
        notFound: resolve(root, '404.html'),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
