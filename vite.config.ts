import react from '@vitejs/plugin-react'
import { existsSync, readFileSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/**
 * Dev-server only: serve the owner's private house plan from gitignored docs/local so it loads
 * on this machine without a file picker. `vite build` ignores this plugin, so nothing private ever
 * reaches dist/ or a deployment; in production the URL simply 404s and the app shows the samples.
 */
const localHouse = (): Plugin => ({
  name: 'local-house-plan',
  apply: 'serve',
  configureServer(server) {
    const file = process.env.LOCAL_HOUSE_PLAN ?? resolve(__dirname, 'docs/local/house/my-house.plan.json')
    server.middlewares.use('/__local/house.plan.json', (_req, res) => {
      if (!existsSync(file)) {
        res.statusCode = 404
        res.end('no local house plan')
        return
      }
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-store')
      res.end(readFileSync(file))
    })
  },
})

/**
 * Dev-server only, same contract as above: serve the owner's haunted photo previews (made by
 * scripts/haunt-photo.mjs) from gitignored docs/local/previews. Never bundled, never deployed;
 * without the folder the manifest 404s and the app hides every Photo button.
 */
const PREVIEW_TYPES: Record<string, string> = { '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }
const localPreviews = (): Plugin => ({
  name: 'local-previews',
  apply: 'serve',
  configureServer(server) {
    const dir = resolve(process.env.LOCAL_PREVIEWS ?? resolve(__dirname, 'docs/local/previews'))
    server.middlewares.use('/__local/previews', (req, res) => {
      const name = decodeURIComponent((req.url ?? '/').split('?')[0]).replace(/^\/+/, '')
      const file = resolve(dir, name)
      const type = PREVIEW_TYPES[extname(file).toLowerCase()]
      if (!name || !type || !file.startsWith(dir + sep) || !existsSync(file)) {
        res.statusCode = 404
        res.end('no local preview')
        return
      }
      res.setHeader('Content-Type', type)
      res.setHeader('Cache-Control', 'no-store')
      res.end(readFileSync(file))
    })
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localHouse(), localPreviews()],
})
