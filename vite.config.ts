import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import shareCover from './api/share-cover.js'
import newsShare from './api/news-share.js'

function articleShareApi(): Plugin {
  return {
    name: 'article-share-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, '')
      for (const [key, value] of Object.entries(env)) {
        if (!process.env[key]) process.env[key] = value
      }
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0]
        if (path === '/api/share-cover') return void shareCover(req, res)
        if (path === '/api/news-share') return void newsShare(req, res)
        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), articleShareApi()],
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/.test(id)) return 'vendor-react'
          if (/[\\/](@tanstack|zod)[\\/]/.test(id)) return 'vendor-data'
          return undefined
        },
      },
    },
  },
})
