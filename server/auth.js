import { randomUUID } from 'node:crypto'
import { getDb } from './db.js'

export const COOKIE = 'sonhar_sessao'
const SETE_DIAS_SEG = 7 * 24 * 60 * 60
const SETE_DIAS_MS = SETE_DIAS_SEG * 1000

export function lerCookie(req, nome) {
  const header = req.headers?.cookie
  if (!header) return null
  for (const parte of header.split(';')) {
    const idx = parte.indexOf('=')
    if (idx === -1) continue
    const chave = parte.slice(0, idx).trim()
    if (chave !== nome) continue
    try {
      return decodeURIComponent(parte.slice(idx + 1).trim())
    } catch {
      return null
    }
  }
  return null
}

export function definirCookieSessao(res, sessaoId) {
  const valor = encodeURIComponent(sessaoId)
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${valor}; Max-Age=${SETE_DIAS_SEG}; Path=/; HttpOnly; SameSite=Lax`,
  )
}

export function limparCookieSessao(res) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax`,
  )
}

export function criarSessao(colaboradorId) {
  const id = randomUUID()
  const expira = new Date(Date.now() + SETE_DIAS_MS).toISOString()
  const db = getDb()
  db.prepare('DELETE FROM sessoes WHERE expira_em <= ?').run(new Date().toISOString())
  db.prepare('INSERT INTO sessoes (id, colaborador_id, expira_em) VALUES (?, ?, ?)').run(id, colaboradorId, expira)
  return id
}

export function apagarSessao(sessaoId) {
  if (!sessaoId) return
  getDb().prepare('DELETE FROM sessoes WHERE id = ?').run(sessaoId)
}

export function colaboradorDaRequisicao(req) {
  const sessaoId = lerCookie(req, COOKIE)
  if (!sessaoId) return null
  const agora = new Date().toISOString()
  return getDb().prepare(`
    SELECT c.id, c.nome, c.email, c.cargo, c.ativo, c.telefone, c.creci, c.criado_em
    FROM sessoes s
    JOIN colaboradores c ON c.id = s.colaborador_id
    WHERE s.id = ? AND s.expira_em > ? AND c.ativo = 1
  `).get(sessaoId, agora) || null
}

export function requireSession(req, res, next) {
  const colaborador = colaboradorDaRequisicao(req)
  if (!colaborador) {
    res.status(401).json({ erro: 'Faça login para continuar.' })
    return
  }
  req.colaborador = colaborador
  next()
}

export function requireAdmin(req, res, next) {
  if (req.colaborador?.cargo !== 'admin') {
    res.status(403).json({ erro: 'Apenas administradores podem alterar colaboradores.' })
    return
  }
  next()
}
