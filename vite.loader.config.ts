import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

/**
 * The discgolfmetrix host page fetches minimal-module-loader.js and `eval()`s
 * it as a classic script. It must therefore be one self-contained IIFE with no
 * import/export statements, so it is built separately from the app.
 */
export default defineConfig({
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/minimal-module-loader.ts', import.meta.url)),
      formats: ['iife'],
      name: 'CactusModuleLoader',
      fileName: () => 'minimal-module-loader.js',
    },
    outDir: 'dist',
    emptyOutDir: false,
    minify: true,
  },
})
