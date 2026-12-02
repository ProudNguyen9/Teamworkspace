import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:5215', changeOrigin: true },
      '/openapi': { target: 'http://localhost:5215', changeOrigin: true },
      '/hubs': { target: 'http://localhost:5215', changeOrigin: true, ws: true },
    },
  },
})
