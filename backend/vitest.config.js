import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.js'],
    globalSetup: ['tests/setup/globalSetup.js'],
    setupFiles: ['tests/setup/env.js'],
    // Các file test dùng chung một replica set; chạy tuần tự cho ổn định.
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000,
  },
});
