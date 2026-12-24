// ESLint config (TODO.refactor/25)
// Enforces: no-explicit-any, no-unused-vars, no-console (warnings),
// no-eval, eqeqeq, Vue 3 recommended, Astro recommended.
//
// Install: npm install --save-dev eslint @eslint/js typescript-eslint \
//          eslint-plugin-vue eslint-plugin-astro globals
// Run:     npm run lint
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'
import pluginAstro from 'eslint-plugin-astro'
import globals from 'globals'

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      '.astro/**',
      'node_modules/**',
      'public/**',
      'concept-model/**',
      'src/components/HomePage.vue.bak',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/essential'],
  ...pluginAstro.configs['flat/recommended'],
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ['**/*.{ts,vue,astro}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // TypeScript already reports undefined identifiers; the core rule
      // duplicates it with false positives on TS-only globals.
      'no-undef': 'off',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-eval': 'error',
      'no-new-func': 'error',
      eqeqeq: 'error',
      'vue/multi-word-component-names': 'off',
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
      },
    },
  },
  {
    files: ['**/*.astro'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
)
