import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  // Same JSX runtime as Next.js, so components can be rendered in unit tests.
  esbuild: { jsx: 'automatic' },
  // 'server-only' throws outside a React Server environment; stub it so server modules can be unit tested.
  resolve: { alias: { 'server-only': resolve(__dirname, 'tests/stubs/server-only.ts'), '@': resolve(__dirname, 'src') } },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
});
