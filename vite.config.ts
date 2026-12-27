import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative URLs, so the build works from any folder or static host.
  base: './',
  plugins: [react()],
})
