import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'

// To allow more languages other than `ts` in `.vue` files, uncomment the following lines:
// import { configureVueProject } from '@vue/eslint-config-typescript'
// configureVueProject({ scriptLangs: ['ts', 'tsx'] })
// More info at https://github.com/vuejs/eslint-config-typescript/#advanced-setup

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{ts,mts,tsx,vue}'],
  },

  globalIgnores([
    '**/dist/**',
    '**/dist-ssr/**',
    '**/coverage/**',
    '**/test-results/**',
    '**/playwright-report/**',
    // Playwright browser binaries contain their own JS; never ours to lint.
    '**/.playwright-browsers/**',
    // Hexo theme sources and their generated output are third-party code.
    'blog/**',
    'public/blog/**',
    // Color Tone Editor is a separately built static app copied into the site.
    'public/tools/color-tone/**',
    // Local Cloudflare Pages dev bundle created by `wrangler pages dev`.
    '.wrangler/**',
  ]),

  pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,

  // Injected stubs (tests, adapters) often accept an argument they intentionally
  // do not use; an underscore prefix marks that intent.
  {
    name: 'app/unused-args',
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },

  // Web Worker modules run outside the window scope. Declare the worker globals
  // explicitly so `sub/**/workers/**` does not produce no-undef noise.
  {
    name: 'app/worker-globals',
    files: ['sub/**/workers/**/*.ts', 'sub/**/*.worker.ts'],
    languageOptions: {
      globals: {
        self: 'readonly',
        postMessage: 'readonly',
        onmessage: 'writable',
        importScripts: 'readonly',
        addEventListener: 'readonly',
        removeEventListener: 'readonly',
      },
    },
  },

  skipFormatting,
)
