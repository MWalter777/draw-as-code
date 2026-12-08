import { defineConfig } from 'vitest/config';

// Database tests (RLS, quotas, concurrency). Run with `npm run test:db`, which starts a
// throwaway PostgreSQL and sets DATABASE_URL.
export default defineConfig({
  test: { environment: 'node', include: ['tests/db/**/*.dbtest.ts'], testTimeout: 30_000, fileParallelism: false },
});
