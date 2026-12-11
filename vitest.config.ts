import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': '/src',
      '@data': '/src/data',
      '@components': '/src/components',
      '@layouts': '/src/layouts',
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    // Run test files serially: newsml.test.ts's beforeAll does a full
    // `astro build`, which clears dist/ while other files are reading the
    // previous build's output when files run in parallel.
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: [
        'src/data/**/*.ts',
        'src/components/**/*.vue',
        'src/components/**/*.astro',
        'src/layouts/**/*.astro',
        'scripts/**/*.mjs',
      ],
      exclude: [
        'src/data/schemas-bundled.json',
        'dist/**',
        'node_modules/**',
        '.astro/**',
      ],
    },
  },
})
