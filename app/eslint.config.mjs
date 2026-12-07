// ESLint (flat config): the recommended rules of ESLint, typescript-eslint and eslint-plugin-ember,
// for the .ts and the .gts files. `npm run lint`.
import js from '@eslint/js'
import ts from 'typescript-eslint'
import ember from 'eslint-plugin-ember/recommended'
import globals from 'globals'

export default ts.config(
  {
    ignores: [
      'dist/',
      'dist-test/',
      'dist-jig/',
      'dist-demo/',
      'tmp/',
      'node_modules/',
      'app/generated/',
      'public/',
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  ember.configs.base,
  ember.configs.gts,
  {
    files: ['**/*.{ts,gts}'],
    languageOptions: {
      parser: ember.parser,
      parserOptions: { projectService: false, extraFileExtensions: ['.gts'] },
      globals: { ...globals.browser },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // The app uses legacy decorators: `@service declare foo: Foo`.
      '@typescript-eslint/no-extraneous-class': 'off',
    },
  },
  {
    files: ['**/*.{mjs,cjs,js}'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // CommonJS: the config files of testem and ember-cli.
    files: ['**/*.cjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
)
