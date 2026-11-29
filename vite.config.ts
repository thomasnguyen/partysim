import react from '@vitejs/plugin-react'
import { existsSync, readFileSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/**
 * Dev-server only, opt-in: `LOCAL_HOUSE_PLAN=docs/local/house/my-house.plan.json npm run dev` boots that private plan
 * instead of the bundled Juniper House. `vite build` ignores this plugin, so nothing private ever reaches dist/ or a
 * deployment; without the variable (and in production) the URL 404s and the app boots the default house.
 */
const localHouse = (): Plugin => ({
  name: 'local-house-plan',
  apply: 'serve',
  configureServer(server) {
    const env = process.env.LOCAL_HOUSE_PLAN
    const file = env ? resolve(import.meta.dirname, env) : null
    server.middlewares.use('/__local/house.plan.json', (_req, res) => {
      if (!file || !existsSync(file)) {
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
    const dir = resolve(process.env.LOCAL_PREVIEWS ?? resolve(import.meta.dirname, 'docs/local/previews'))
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

/**
 * Build only: main.tsx asks for the app (App.tsx and react-dom) with a dynamic import so the house query can leave
 * first, but on a slow network the app chunk is most of the wait. This lists it, its imports and its stylesheet in
 * index.html so the browser fetches them beside the small entry instead of after it.
 */
const preloadApp = (): Plugin => ({
  name: 'preload-app-chunk',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_html, ctx) {
      const bundle = ctx.bundle
      if (!bundle) return
      const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
      const entry = chunks.find((c) => c.isEntry)
      const roots = chunks.filter((c) => c.facadeModuleId && (/\/src\/App\.tsx$/.test(c.facadeModuleId) || /react-dom\/client\.js$/.test(c.facadeModuleId)))
      if (!entry || !roots.length) return
      // everything the entry already pulls in statically has its own modulepreload from Vite
      const have = new Set<string>()
      const mark = (name: string) => {
        const c = bundle[name]
        if (have.has(name) || c?.type !== 'chunk') return
        have.add(name)
        c.imports.forEach(mark)
      }
      mark(entry.fileName)
      const js: string[] = []
      const css = new Set<string>()
      const walk = (name: string) => {
        if (have.has(name)) return
        have.add(name)
        const c = bundle[name]
        if (c?.type !== 'chunk') return
        c.imports.forEach(walk)
        js.push(name)
        c.viteMetadata?.importedCss.forEach((f) => css.add(f))
      }
      roots.forEach((c) => walk(c.fileName))
      return [
        ...[...css].map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'style', crossorigin: true, href: `/${f}` }, injectTo: 'head' as const })),
        ...js.map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${f}` }, injectTo: 'head' as const })),
      ]
    },
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localHouse(), localPreviews(), preloadApp()],
})
