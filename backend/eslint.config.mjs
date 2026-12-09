// @ts-check
import eslint from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'eslint.config.mjs'] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  eslintConfigPrettier,
  {
    languageOptions: {
      globals: { ...globals.node, ...globals.jest },
    },
    rules: {
      // Permite parâmetros não usados prefixados com "_".
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // Regra de dependência: o domínio só contém lógica pura.
    files: ['src/**/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@nestjs/*', '@prisma/*', 'express', 'zod'],
              message: 'O domínio deve ser puro: sem framework, banco ou validação de fronteira.',
            },
            {
              group: ['**/database/**', '**/llm/**', '**/common/**'],
              message: 'O domínio não pode depender de infraestrutura.',
            },
          ],
        },
      ],
    },
  },
);
