import { defineConfig } from 'vite'
import solidPlugin from 'vite-plugin-solid'
import path from 'path'

export default defineConfig({
  plugins: [solidPlugin()],
  resolve: {
    alias: {
      '@teleport/neko-portal': path.resolve(__dirname, '../../src'),
    },
  },
  server: {
    port: 3001,
  },
  build: {
    target: 'esnext',
  },
})
