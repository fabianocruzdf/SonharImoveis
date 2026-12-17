import { Router } from 'express'
import { getDb } from '../db.js'
import { hashPassword } from '../password.js'
import { requireAdmin, requireSession } from '../auth.js'
import { asyncRoute, idNumerico } from '../http.js'
import { toPublicColaborador } from '../shape.js'
import { validarColaborador } from '../validate.js'

export const colaboradoresRouter = Router()

const NAO_ENCONTRADO = 'Colaborador não encontrado.'

colaboradoresRouter.use(requireSession)

function outrosAdminsAtivos(id) {
  const row = getDb().prepare(`
    SELECT COUNT(*) AS n FROM colaboradores
    WHERE cargo = 'admin' AND ativo = 1 AND id != ?
  `).get(id)
  return Number(row?.n || 0)
}

function emailDuplicado(err, res) {
  if (/UNIQUE/i.test(err?.message || '')) {
    res.status(409).json({ erro: 'E-mail já cadastrado.' })
    return true
  }
  return false
}

colaboradoresRouter.get('/', (req, res) => {
  const rows = getDb().prepare(`
    SELECT id, nome, email, telefone, cargo, creci, ativo, criado_em
    FROM colaboradores
    ORDER BY id ASC
  `).all()
  res.json(rows.map(toPublicColaborador))
})

colaboradoresRouter.post('/', requireAdmin, (req, res) => {
  const parsed = validarColaborador(req.body)
  if (parsed.erro) {
    res.status(400).json({ erro: parsed.erro })
    return
  }
  const v = parsed.value
  try {
    const info = getDb().prepare(`
      INSERT INTO colaboradores (nome, email, telefone, cargo, creci, senha_hash, ativo, criado_em)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      v.nome,
      v.email,
      v.telefone ?? null,
      v.cargo,
      v.creci ?? null,
      hashPassword(v.senha),
      v.ativo ? 1 : 0,
      new Date().toISOString(),
    )
    const row = getDb().prepare(`
      SELECT id, nome, email, telefone, cargo, creci, ativo, criado_em
      FROM colaboradores WHERE id = ?
    `).get(Number(info.lastInsertRowid))
    res.json(toPublicColaborador(row))
  } catch (err) {
    if (emailDuplicado(err, res)) return
    throw err
  }
})

colaboradoresRouter.get('/:id', (req, res) => {
  const id = idNumerico(req, res, NAO_ENCONTRADO)
  if (id == null) return
  const row = getDb().prepare(`
    SELECT id, nome, email, telefone, cargo, creci, ativo, criado_em
    FROM colaboradores WHERE id = ?
  `).get(id)
  if (!row) {
    res.status(404).json({ erro: NAO_ENCONTRADO })
    return
  }
  res.json(toPublicColaborador(row))
})

colaboradoresRouter.put('/:id', requireAdmin, (req, res) => {
  const id = idNumerico(req, res, NAO_ENCONTRADO)
  if (id == null) return
  const atual = getDb().prepare('SELECT * FROM colaboradores WHERE id = ?').get(id)
  if (!atual) {
    res.status(404).json({ erro: NAO_ENCONTRADO })
    return
  }
  const parsed = validarColaborador(req.body, { parcial: true })
  if (parsed.erro) {
    res.status(400).json({ erro: parsed.erro })
    return
  }
  const v = parsed.value
  const cargo = v.cargo ?? atual.cargo
  const ativo = v.ativo !== undefined ? v.ativo : Boolean(Number(atual.ativo))
  const eraAdminAtivo = atual.cargo === 'admin' && Number(atual.ativo) === 1
  if (eraAdminAtivo && !(cargo === 'admin' && ativo) && outrosAdminsAtivos(id) === 0) {
    res.status(400).json({ erro: 'Não é possível rebaixar ou desativar o único administrador.' })
    return
  }
  try {
    getDb().prepare(`
      UPDATE colaboradores
      SET nome = ?, email = ?, telefone = ?, cargo = ?, creci = ?, senha_hash = ?, ativo = ?
      WHERE id = ?
    `).run(
      v.nome ?? atual.nome,
      v.email ?? atual.email,
      v.telefone !== undefined ? v.telefone : atual.telefone,
      cargo,
      v.creci !== undefined ? v.creci : atual.creci,
      v.senha ? hashPassword(v.senha) : atual.senha_hash,
      ativo ? 1 : 0,
      id,
    )
  } catch (err) {
    if (emailDuplicado(err, res)) return
    throw err
  }
  if (!ativo) getDb().prepare('DELETE FROM sessoes WHERE colaborador_id = ?').run(id)
  const row = getDb().prepare(`
    SELECT id, nome, email, telefone, cargo, creci, ativo, criado_em
    FROM colaboradores WHERE id = ?
  `).get(id)
  res.json(toPublicColaborador(row))
})

colaboradoresRouter.delete('/:id', requireAdmin, asyncRoute(async (req, res) => {
  const id = idNumerico(req, res, NAO_ENCONTRADO)
  if (id == null) return
  const atual = getDb().prepare('SELECT id, cargo, ativo FROM colaboradores WHERE id = ?').get(id)
  if (!atual) {
    res.status(404).json({ erro: NAO_ENCONTRADO })
    return
  }
  if (atual.cargo === 'admin' && Number(atual.ativo) === 1 && outrosAdminsAtivos(id) === 0) {
    res.status(400).json({ erro: 'Não é possível excluir o único administrador.' })
    return
  }
  getDb().prepare('DELETE FROM sessoes WHERE colaborador_id = ?').run(id)
  getDb().prepare('DELETE FROM colaboradores WHERE id = ?').run(id)
  res.json({ ok: true })
}))
