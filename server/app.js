import { existsSync } from 'node:fs'
import path from 'node:path'
import express from 'express'
import { getDb, dataDir } from './db.js'
import { errorHandler } from './http.js'
import { authRouter } from './routes/auth.js'
import { clientesRouter } from './routes/clientes.js'
import { colaboradoresRouter } from './routes/colaboradores.js'
import { imoveisAdminRouter, imoveisPublicRouter } from './routes/imoveis.js'

function distDir() {
  return path.resolve(process.cwd(), 'dist')
}

function arquivoSeguro(root, candidate) {
  const base = path.resolve(root)
  const full = path.resolve(candidate)
  if (full !== base && !full.startsWith(base + path.sep)) return null
  return full
}

function busca(req) {
  const bruto = req.originalUrl || req.url || ''
  const idx = bruto.indexOf('?')
  return idx === -1 ? '' : bruto.slice(idx)
}

function redirecionar(res, destino) {
  res.status(301)
  res.setHeader('Location', destino)
  res.end()
}

function enviarPagina(rel) {
  return (req, res, next) => {
    const full = arquivoSeguro(distDir(), path.join(distDir(), rel))
    if (!full || !existsSync(full)) {
      next()
      return
    }
    res.sendFile(full, (err) => {
      if (err) next(err)
    })
  }
}

function montarEstatico(app) {
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next()
      return
    }
    const pathname = req.path || '/'
    const search = busca(req)
    if (pathname.toLowerCase().endsWith('.html')) {
      const semExtensao = pathname.slice(0, -5)
      const destino = semExtensao === '/index' ? '/' : (semExtensao || '/')
      redirecionar(res, destino + search)
      return
    }
    if (pathname === '/imoveis/' || pathname === '/sobre/') {
      redirecionar(res, pathname.slice(0, -1) + search)
      return
    }
    next()
  })

  app.get('/', enviarPagina('index.html'))
  app.get('/imoveis', enviarPagina('imoveis.html'))
  app.get('/sobre', enviarPagina('sobre.html'))
  app.get(['/adm', '/adm/'], enviarPagina(path.join('adm', 'index.html')))

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next()
      return
    }
    if (req.path.includes('.')) {
      next()
      return
    }
    const rel = req.path.replace(/^\/+/, '').replace(/\/+$/, '')
    if (!rel || rel.includes('..')) {
      next()
      return
    }
    const root = distDir()
    const html = arquivoSeguro(root, path.join(root, `${rel}.html`))
    const index = arquivoSeguro(root, path.join(root, rel, 'index.html'))
    const escolhido = html && existsSync(html) ? html : index && existsSync(index) ? index : null
    if (!escolhido) {
      next()
      return
    }
    res.sendFile(escolhido, (err) => {
      if (err) next(err)
    })
  })

  app.use(express.static(distDir(), {
    index: false,
    fallthrough: true,
    dotfiles: 'ignore',
    redirect: false,
  }))

  app.use((req, res) => {
    res.status(404).type('text/plain; charset=utf-8').send('Não encontrado\n')
  })
}

export function createApp({ serveStatic = false } = {}) {
  getDb()
  const app = express()
  app.disable('x-powered-by')

  app.get('/health', (req, res) => {
    res.type('text/plain').send('ok\n')
  })

  const uploads = path.join(dataDir(), 'uploads')
  app.use('/uploads', express.static(uploads, {
    index: false,
    fallthrough: true,
    dotfiles: 'deny',
    redirect: false,
  }))
  app.use('/uploads', (req, res) => {
    res.status(404).type('text/plain; charset=utf-8').send('Não encontrado\n')
  })

  app.use('/api', express.json({ limit: '1mb' }))
  app.use('/api/auth', authRouter)
  app.use('/api/admin/clientes', clientesRouter)
  app.use('/api/admin/colaboradores', colaboradoresRouter)
  app.use('/api/admin/imoveis', imoveisAdminRouter)
  app.use('/api/imoveis', imoveisPublicRouter)
  app.use('/api', (req, res) => {
    res.status(404).json({ erro: 'Rota não encontrada.' })
  })

  if (serveStatic) montarEstatico(app)
  else {
    app.use((req, res) => {
      res.status(404).json({ erro: 'Rota não encontrada.' })
    })
  }

  app.use(errorHandler)
  return app
}

let devApp = null

function caminho(req) {
  const raw = req.originalUrl || req.url || '/'
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      return new URL(raw).pathname || '/'
    } catch {
      return '/'
    }
  }
  const pathOnly = raw.split('?')[0] || '/'
  return pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`
}

export function apiMiddleware(req, res, next) {
  const pathOnly = caminho(req)
  const handled = pathOnly === '/health'
    || pathOnly === '/api'
    || pathOnly.startsWith('/api/')
    || pathOnly === '/uploads'
    || pathOnly.startsWith('/uploads/')
  if (!handled) {
    next()
    return
  }
  if (!req.originalUrl) req.originalUrl = req.url
  try {
    if (!devApp) devApp = createApp({ serveStatic: false })
  } catch (err) {
    console.error(err)
    res.statusCode = 500
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ erro: 'Erro ao iniciar o servidor.' }))
    return
  }
  return devApp(req, res, next)
}
