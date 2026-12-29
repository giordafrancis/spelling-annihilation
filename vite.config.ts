import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  // Readable output, so the published page can still be edited.
  build: { minify: false, modulePreload: false },
})
