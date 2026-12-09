import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // every file boots its own MongoDB; one at a time is kinder to laptops
    fileParallelism: false,
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
