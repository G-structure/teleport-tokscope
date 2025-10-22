import { defineConfig } from 'vite'
import solidPlugin from 'vite-plugin-solid'

export default defineConfig(({ mode }) => {
  // Dev mode: run the example dashboard from src/examples/
  if (mode === 'development') {
    return {
      plugins: [solidPlugin()],
      root: './src/examples',
      server: {
        port: 3000,
        strictPort: true, // Don't try other ports
        open: true,
      },
      optimizeDeps: {
        exclude: ['playwright', 'playwright-core'],
      },
      resolve: {
        alias: {
          // Prevent Playwright from being bundled
          playwright: 'playwright',
          'playwright-core': 'playwright-core',
        },
      },
    }
  }

  // Build mode: build the library
  return {
    plugins: [solidPlugin()],
    build: {
      target: 'esnext',
      lib: {
        entry: './src/index.ts',
        formats: ['es'],
        fileName: 'index',
      },
      rollupOptions: {
        external: ['solid-js', 'solid-js/web', 'solid-js/store', 'playwright'],
      },
    },
  }
})
