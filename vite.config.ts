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
      input: Object.fromEntries(pages.map((p) => [p.name, resolve(root, p.file)])),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
