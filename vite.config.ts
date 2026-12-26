import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: './',
  build: { outDir: mode === 'desktop' ? 'desktop/app' : 'dist', chunkSizeWarningLimit: 1200 },
}))
