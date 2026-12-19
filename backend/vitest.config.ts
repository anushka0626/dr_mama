import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/modules/voice/__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/modules/voice/**/*.ts'],
      exclude: ['src/modules/voice/__tests__/**', 'src/modules/voice/devServer.ts'],
    },
  },
});
