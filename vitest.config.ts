import { defineConfig } from 'vitest/config';

// Unit tests live next to the code they test (*.test.ts). Playwright owns tests/.
export default defineConfig({
  test: {
    include: ['packages/**/src/**/*.test.ts', 'apps/**/src/**/*.test.ts'],
    exclude: ['**/node_modules/**'],
  },
});
