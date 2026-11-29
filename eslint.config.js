import js from '@eslint/js';
import playwright from 'eslint-plugin-playwright';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/dist-demo/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Non-null assertions are used deliberately after auth preHandlers (req.user!).
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    files: [
      'apps/api/**',
      'apps/worker/**',
      'apps/mock-sam/**',
      'packages/**',
      'tests/**',
      '*.config.ts',
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    files: ['tests/**/*.ts'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      // Fixtures used only for their side effect (a signed-in page) still need to be requested.
      'playwright/no-conditional-in-test': 'off',
      'playwright/no-conditional-expect': 'off',
      // Proving an email was NOT sent needs a short fixed wait; it's commented where used.
      'playwright/no-wait-for-timeout': 'off',
      // test.skip(condition, reason) is how optional services (Mailpit) are handled.
      'playwright/no-skipped-test': ['warn', { allowConditional: true }],
    },
  },
);
