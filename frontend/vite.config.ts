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
  build: {
    rollupOptions: {
      output: {
        // tách vendor nặng thành chunk riêng — cache lâu dài, không chặn app code
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined
          if (/node_modules[/\\](react|react-dom|react-router|scheduler)/.test(id)) return 'vendor-react'
          if (id.includes('@tanstack')) return 'vendor-query'
          if (/node_modules[/\\](quill|yjs|y-quill|lib0|quill-cursors|quill-delta)/.test(id)) return 'vendor-editor'
          if (id.includes('@microsoft/signalr')) return 'vendor-realtime'
          return undefined
        },
      },
    },
  },
})
