import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { cspPlugin } from './build/csp.ts'

export default defineConfig({
  // Relative file paths, so the built app works from any folder (GitHub Pages serves it from /TA-Bill-Calculator/).
  base: './',
  plugins: [react(), cspPlugin()],
  test: {
    environment: 'jsdom',
    setupFiles: ['vitest.setup.ts'],
    css: false,
  },
})
