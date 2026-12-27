import { mkdir, writeFile } from 'node:fs/promises'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Chỉ khi chạy dev: nhận ảnh xem trước do /iot-gallery-dev.html chụp rồi ghi vào public/iot-previews. */
const iotPreviews = (): Plugin => ({
  name: 'iot-previews',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__iot-previews', (req, res) => {
      const m = /^\/(templates|items)\/([a-z0-9-]+)$/.exec(req.url ?? '')
      // chỉ nhận từ chính trang dev, không cho web khác ghi vào máy
      if (req.method !== 'POST' || !m || req.headers['sec-fetch-site'] !== 'same-origin') { res.statusCode = 400; res.end(); return }
      const parts: Buffer[] = []
      req.on('data', (c: Buffer) => parts.push(c))
      req.on('end', () => {
        const dir = new URL(`./public/iot-previews/${m[1]}/`, import.meta.url)
        void mkdir(dir, { recursive: true }).then(() => writeFile(new URL(`${m[2]}.webp`, dir), Buffer.concat(parts)))
          .then(() => { res.statusCode = 204; res.end() }, () => { res.statusCode = 500; res.end() })
      })
    })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), iotPreviews()],
  server: {
    port: Number(process.env.VITE_PORT ?? 5174),
    proxy: (() => {
      const api = process.env.API_PROXY_TARGET ?? 'http://localhost:5215'
      const sb = process.env.SB_PROXY_TARGET ?? 'http://localhost:5017'
      return {
        '/api': { target: api, changeOrigin: true },
        '/openapi': { target: api, changeOrigin: true },
        '/hubs': { target: api, changeOrigin: true, ws: true },
        '/sb/api': { target: sb, changeOrigin: true, rewrite: (p: string) => p.replace(/^\/sb/, '') },
        '/sb/hubs': { target: sb, changeOrigin: true, ws: true, rewrite: (p: string) => p.replace(/^\/sb/, '') },
        '/sb/uploads': { target: sb, changeOrigin: true, rewrite: (p: string) => p.replace(/^\/sb/, '') },
      }
    })(),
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
