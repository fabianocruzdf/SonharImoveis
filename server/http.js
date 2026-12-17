import multer from 'multer'

export class HttpError extends Error {
  constructor(status, erro) {
    super(erro)
    this.status = status
    this.erro = erro
  }
}

export function idNumerico(req, res, mensagem) {
  if (!/^\d+$/.test(String(req.params.id || ''))) {
    res.status(404).json({ erro: mensagem })
    return null
  }
  return Number(req.params.id)
}

export function asyncRoute(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err)
    return
  }

  if (err instanceof multer.MulterError) {
    const mensagens = {
      LIMIT_FILE_SIZE: 'Cada foto pode ter no máximo 8 MB.',
      LIMIT_FILE_COUNT: 'Envie no máximo 12 fotos.',
      LIMIT_UNEXPECTED_FILE: 'Envie as fotos no campo fotos.',
    }
    res.status(400).json({ erro: mensagens[err.code] || 'Não foi possível receber as fotos.' })
    return
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ erro: err.erro })
    return
  }

  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
    res.status(400).json({ erro: 'JSON inválido.' })
    return
  }

  console.error(err)
  res.status(500).json({ erro: 'Erro interno.' })
}
