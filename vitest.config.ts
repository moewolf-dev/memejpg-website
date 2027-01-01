import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// Keep aliases in sync with vite.config.ts. This config is intentionally small:
// unit tests must not depend on Vuetify, auto-import or the dev server.
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@sub': fileURLToPath(new URL('./sub', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['sub/**/*.spec.ts', 'tests/unit/**/*.spec.ts', 'tests/component/**/*.spec.ts'],
    exclude: ['**/node_modules/**', 'tests/e2e/**', 'tests/visual/**'],
    setupFiles: ['tests/helpers/setup.ts'],
    // Fail fast with a clear environment error if the machine is low on memory.
    globalSetup: ['tests/helpers/vitest-memory-setup.ts'],
    restoreMocks: true,
    // Vuetify ships .css side-effect imports; let Vite transform them instead of
    // Node's ESM loader (which rejects .css outright).
    server: {
      deps: {
        inline: ['vuetify'],
      },
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['sub/**/*.ts'],
      exclude: ['sub/**/*.spec.ts', 'sub/**/types/**'],
    },
  },
})
