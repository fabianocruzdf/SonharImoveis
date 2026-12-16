import { defineConfig } from 'vite'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))

const pages = {
  index: 'index.html',
  sobre: 'sobre.html',
  imoveis: 'imoveis.html',
}

const input = {}
for (const [name, file] of Object.entries(pages)) {
  const full = resolve(root, file)
  if (existsSync(full)) {
    input[name] = full
  }
}

function cleanHtmlUrls() {
  const rewrite = (req, res, next) => {
    const raw = req.url || '/'
    const queryAt = raw.indexOf('?')
    const path = queryAt === -1 ? raw : raw.slice(0, queryAt)
    const search = queryAt === -1 ? '' : raw.slice(queryAt)

    if (path === '/index.html') {
      res.writeHead(301, { Location: `/${search}` })
      res.end()
      return
    }

    if (path.endsWith('.html')) {
      res.writeHead(301, { Location: path.slice(0, -'.html'.length) + search })
      res.end()
      return
    }

    if (path.length > 1 && path.endsWith('/')) {
      const trimmed = path.slice(0, -1)
      if (existsSync(resolve(root, `${trimmed.slice(1)}.html`))) {
        res.writeHead(301, { Location: trimmed + search })
        res.end()
        return
      }
    }

    next()
  }

  return {
    name: 'clean-html-urls',
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
      server.middlewares.use((req, _res, next) => {
        const raw = req.url || '/'
        const queryAt = raw.indexOf('?')
        const path = queryAt === -1 ? raw : raw.slice(0, queryAt)
        const search = queryAt === -1 ? '' : raw.slice(queryAt)
        if (path !== '/' && !path.includes('.')) {
          const disk = resolve(root, 'dist', `${path.slice(1)}.html`)
          if (existsSync(disk)) req.url = `${path}.html${search}`
        }
        next()
      })
    },
  }
}

export default defineConfig({
  appType: 'mpa',
  plugins: [cleanHtmlUrls()],
  build: {
    rollupOptions: {
      input,
    },
  },
})
