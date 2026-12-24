import { copyFileSync, mkdirSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { resolve } from 'node:path'

import { defineConfig } from 'vite'

const nodeBuiltins = new Set([...builtinModules, ...builtinModules.map((moduleName) => `node:${moduleName}`)])

const obsidianExternal = (id) =>
  id === 'obsidian' || id === 'electron' || nodeBuiltins.has(id) || nodeBuiltins.has(id.replace(/^node:/, ''))

export default defineConfig(({ mode }) => ({
  plugins: [
    {
      name: 'copy-obsidian-assets',
      closeBundle() {
        // Obsidian requires the manifest in the root of the repository.
        const rootDir = resolve(process.cwd(), '../..')
        const distDir = resolve(process.cwd(), 'dist')
        mkdirSync(distDir, { recursive: true })

        for (const asset of ['manifest.json', 'versions.json']) {
          copyFileSync(resolve(rootDir, asset), resolve(distDir, asset))
        }
      },
    },
  ],
  // Vite keeps it in library builds, but `process` doesn't exist in Obsidian on mobile.
  define: {
    'process.env.NODE_ENV': JSON.stringify(mode),
  },
  build: {
    sourcemap: mode === 'production' ? false : 'inline',
    cssCodeSplit: false,
    lib: {
      entry: resolve(process.cwd(), 'src/main.ts'),
      formats: ['cjs'],
      fileName: () => 'main.js',
    },
    rollupOptions: {
      external: obsidianExternal,
      output: {
        assetFileNames: 'styles.[ext]',
        exports: 'named',
      },
    },
  },
}))
