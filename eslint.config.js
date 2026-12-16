import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/*.config.*', 'api/src/db/migrations/**'],
  },
  ...tseslint.configs.recommended,
);
