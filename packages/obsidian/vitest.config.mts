import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      obsidian: resolve(import.meta.dirname, 'tests/mocks/obsidian.ts'),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    server: {
      deps: {
        // These packages import CSS, which Node cannot load on its own.
        inline: [/@arktikum\//],
      },
    },
  },
})
