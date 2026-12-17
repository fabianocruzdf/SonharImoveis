import { Router } from 'express'
import { getDb } from '../db.js'
import { requireSession } from '../auth.js'
import { asyncRoute, idNumerico } from '../http.js'
import { toPublicCliente } from '../shape.js'
import { validarCliente } from '../validate.js'

export const clientesRouter = Router()

const NAO_ENCONTRADO = 'Cliente não encontrado.'

clientesRouter.use(requireSession)

clientesRouter.get('/', (req, res) => {
  const rows = getDb().prepare('SELECT * FROM clientes ORDER BY id ASC').all()
  res.json(rows.map(toPublicCliente))
})

clientesRouter.post('/', (req, res) => {
  const parsed = validarCliente(req.body)
  if (parsed.erro) {
    res.status(400).json({ erro: parsed.erro })
    return
  }
  const v = parsed.value
  const info = getDb().prepare(`
    INSERT INTO clientes (nome, email, telefone, interesse, observacao, criado_em)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(v.nome, v.email ?? null, v.telefone ?? null, v.interesse ?? null, v.observacao ?? null, new Date().toISOString())
  const row = getDb().prepare('SELECT * FROM clientes WHERE id = ?').get(Number(info.lastInsertRowid))
  res.json(toPublicCliente(row))
})

clientesRouter.get('/:id', (req, res) => {
  const id = idNumerico(req, res, NAO_ENCONTRADO)
  if (id == null) return
  const row = getDb().prepare('SELECT * FROM clientes WHERE id = ?').get(id)
  if (!row) {
    res.status(404).json({ erro: NAO_ENCONTRADO })
    return
  }
  res.json(toPublicCliente(row))
})

clientesRouter.put('/:id', (req, res) => {
  const id = idNumerico(req, res, NAO_ENCONTRADO)
  if (id == null) return
  const atual = getDb().prepare('SELECT * FROM clientes WHERE id = ?').get(id)
  if (!atual) {
    res.status(404).json({ erro: NAO_ENCONTRADO })
    return
  }
  const parsed = validarCliente(req.body, { parcial: true })
  if (parsed.erro) {
    res.status(400).json({ erro: parsed.erro })
    return
  }
  const v = parsed.value
  const nome = v.nome ?? atual.nome
  const email = v.email !== undefined ? v.email : atual.email
  const telefone = v.telefone !== undefined ? v.telefone : atual.telefone
  const interesse = v.interesse !== undefined ? v.interesse : atual.interesse
  const observacao = v.observacao !== undefined ? v.observacao : atual.observacao
  getDb().prepare(`
    UPDATE clientes
    SET nome = ?, email = ?, telefone = ?, interesse = ?, observacao = ?
    WHERE id = ?
  `).run(nome, email, telefone, interesse, observacao, id)
  const row = getDb().prepare('SELECT * FROM clientes WHERE id = ?').get(id)
  res.json(toPublicCliente(row))
})

clientesRouter.delete('/:id', asyncRoute(async (req, res) => {
  const id = idNumerico(req, res, NAO_ENCONTRADO)
  if (id == null) return
  const info = getDb().prepare('DELETE FROM clientes WHERE id = ?').run(id)
  if (!Number(info.changes)) {
    res.status(404).json({ erro: NAO_ENCONTRADO })
    return
  }
  res.json({ ok: true })
}))
