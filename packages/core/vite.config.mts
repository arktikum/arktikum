import { resolve } from 'node:path'

import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import checker from 'vite-plugin-checker'

import { dynamicTSConfig, externalizeAllDependencies } from '../../vite.config.mjs'

export default defineConfig({
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV),
  },
  plugins: [
    dts({
      rollupTypes: true,
      tsconfigPath: dynamicTSConfig(),
    }),
    checker({
      typescript: {
        tsconfigPath: dynamicTSConfig(),
      },
    }),
  ],
  build: {
    sourcemap: true,
    lib: {
      entry: {
        index: resolve(process.cwd(), 'src/index.ts'),
        board: resolve(process.cwd(), 'src/board.ts'),
      },
      name: 'ArktikumCore',
      fileName: (_format, entryName) => `${entryName}.js`,
      formats: ['es'],
    },
    rollupOptions: {
      external: (id) => {
        if (id === 'react' || id === 'react-dom' || id.startsWith('react/') || id.startsWith('react-dom/')) {
          return true
        }
        return externalizeAllDependencies(id, resolve(process.cwd(), './package.json'))
      },
      output: {
        assetFileNames: 'styles.[ext]',
      },
    },
  },
})
