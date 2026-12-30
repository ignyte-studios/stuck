import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `vite build --mode preview-page` makes one self-contained solo page without a server
export default defineConfig(({ mode }) => {
  const page = mode === 'preview-page'
  return {
    define: { __COOP__: JSON.stringify(!page) },
    plugins: [svelte(), page && viteSingleFile()],
    // `npm run dev:server` serves the co-op API next to the Vite dev server
    server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
    build: { target: 'es2022', outDir: page ? 'dist-page' : 'dist', chunkSizeWarningLimit: 1500 },
  }
})
