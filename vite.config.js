import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const proxy = { '/api': { target: process.env.LOCAL_API_TARGET || 'http://127.0.0.1:18011', changeOrigin: false, rewrite: (path) => path.replace(/^\/api/, '') } };

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    cssCodeSplit: false,
    rollupOptions: { output: { assetFileNames: (asset) => asset.names?.some((name) => name.endsWith('.css')) ? 'assets/style.css' : 'assets/[name]-[hash][extname]' } },
  },
  preview: { proxy },
  server: {
    proxy,
    port: process.env.PORT ? Number(process.env.PORT) : 5173,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    exclude: ['**/node_modules/**', '**/archive/**', '**/dist/**'],
  },
})
