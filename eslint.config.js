import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['vendor/'] },
  js.configs.recommended,
  { rules: { eqeqeq: ['error', 'always', { null: 'ignore' }], 'prefer-const': 'error' } },
  { files: ['src/**'], languageOptions: { globals: globals.browser } },
  { files: ['tests/**', 'scripts/**'], languageOptions: { globals: globals.node } },
];
