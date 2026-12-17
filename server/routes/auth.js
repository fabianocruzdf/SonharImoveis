import { Router } from 'express'
import { verifyPassword } from '../password.js'
import { getDb } from '../db.js'
import { toAuthUser } from '../shape.js'
import {
  apagarSessao,
  colaboradorDaRequisicao,
  criarSessao,
  definirCookieSessao,
  lerCookie,
  limparCookieSessao,
  COOKIE,
} from '../auth.js'

export const authRouter = Router()

authRouter.post('/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  const senha = String(req.body?.senha ?? '')
  const recusar = () => res.status(401).json({ erro: 'E-mail ou senha inválidos.' })
  if (!email || !senha) {
    recusar()
    return
  }
  const row = getDb().prepare('SELECT * FROM colaboradores WHERE email = ?').get(email)
  if (!row || !Number(row.ativo) || !verifyPassword(senha, row.senha_hash)) {
    recusar()
    return
  }
  definirCookieSessao(res, criarSessao(row.id))
  res.json(toAuthUser(row))
})

authRouter.post('/logout', (req, res) => {
  apagarSessao(lerCookie(req, COOKIE))
  limparCookieSessao(res)
  res.json({ ok: true })
})

authRouter.get('/eu', (req, res) => {
  const colaborador = colaboradorDaRequisicao(req)
  if (!colaborador) {
    res.status(401).json({ erro: 'Faça login para continuar.' })
    return
  }
  res.json(toAuthUser(colaborador))
})
