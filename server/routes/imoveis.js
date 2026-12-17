import path from 'node:path'
import { rmSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import multer from 'multer'
import { getDb, dataDir } from '../db.js'
import { requireSession } from '../auth.js'
import { asyncRoute, idNumerico } from '../http.js'
import { parseJsonArray, toPublicImovel } from '../shape.js'
import { camposRascunho, validarImovel } from '../validate.js'
import { geocode } from '../geocode.js'
import { gerarLegenda } from '../gemini.js'
import {
  apagarPasta,
  moverRascunhoParaImovel,
  rascunhoIdValido,
  salvarFotosRascunho,
} from '../photos.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 12 },
})

const NAO_ENCONTRADO = 'Imóvel não encontrado.'
const CAMPOS_EDICAO = [
  'titulo', 'finalidade', 'tipo', 'bairro', 'cidade', 'endereco',
  'preco', 'condominio', 'area', 'quartos', 'banheiros', 'vagas',
  'descricao', 'comodidades', 'destaque', 'fotos', 'lat', 'lng',
]

export const imoveisAdminRouter = Router()
export const imoveisPublicRouter = Router()

imoveisPublicRouter.get('/', (req, res) => {
  const rows = getDb().prepare('SELECT * FROM imoveis ORDER BY id ASC').all()
  res.json(rows.map(toPublicImovel))
})

imoveisAdminRouter.use(requireSession)

imoveisAdminRouter.get('/', (req, res) => {
  const rows = getDb().prepare('SELECT * FROM imoveis ORDER BY id ASC').all()
  res.json(rows.map(toPublicImovel))
})

function limparRascunhosVencidos() {
  const agora = new Date().toISOString()
  const db = getDb()
  const velhos = db.prepare(`
    SELECT id FROM rascunhos WHERE expira_em IS NULL OR expira_em <= ?
  `).all(agora)
  for (const row of velhos) {
    if (!rascunhoIdValido(row.id)) continue
    rmSync(path.join(dataDir(), 'uploads', 'rascunhos', row.id), { recursive: true, force: true })
  }
  db.prepare('DELETE FROM rascunhos WHERE expira_em IS NULL OR expira_em <= ?').run(agora)
}

imoveisAdminRouter.post('/rascunho', upload.array('fotos', 12), asyncRoute(async (req, res) => {
  limparRascunhosVencidos()
  const id = randomUUID()
  const files = Array.isArray(req.files) ? req.files : []
  let salvo
  try {
    salvo = await salvarFotosRascunho(id, files)
    const fields = camposRascunho(req.body)
    const ia = await gerarLegenda({ fields, images: salvo.paraIa })
    const expira = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    getDb().prepare(`
      INSERT INTO rascunhos (id, colaborador_id, payload, fotos, expira_em)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      id,
      req.colaborador.id,
      JSON.stringify({ ...fields, titulo: ia.titulo, descricao: ia.descricao }),
      JSON.stringify(salvo.urls),
      expira,
    )
    const body = {
      id,
      fotos: salvo.urls,
      titulo: ia.titulo,
      descricao: ia.descricao,
    }
    if (ia.aviso) body.aviso = ia.aviso
    res.json(body)
  } catch (err) {
    await apagarPasta(salvo?.dir || path.join(dataDir(), 'uploads', 'rascunhos', id))
    throw err
  }
}))

async function resolverCoordenadas(imovel) {
  let lat = imovel.lat
  let lng = imovel.lng
  if (lat != null && lng != null) return { lat, lng }
  const geo = await geocode({
    endereco: imovel.endereco,
    bairro: imovel.bairro,
    cidade: imovel.cidade,
  })
  if (geo) return geo
  return { lat: lat ?? null, lng: lng ?? null }
}

function inserirImovel(v, coords, colaboradorId) {
  const info = getDb().prepare(`
    INSERT INTO imoveis (
      titulo, finalidade, tipo, bairro, cidade, endereco, lat, lng,
      preco, condominio, area, quartos, banheiros, vagas, descricao,
      comodidades, destaque, fotos, criado_por, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?)
  `).run(
    v.titulo,
    v.finalidade,
    v.tipo,
    v.bairro,
    v.cidade,
    v.endereco,
    coords.lat,
    coords.lng,
    v.preco,
    v.condominio,
    v.area,
    v.quartos,
    v.banheiros,
    v.vagas,
    v.descricao,
    JSON.stringify(v.comodidades),
    v.destaque ? 1 : 0,
    colaboradorId,
    new Date().toISOString(),
  )
  return Number(info.lastInsertRowid)
}

imoveisAdminRouter.post('/', asyncRoute(async (req, res) => {
  const body = req.body ?? {}
  const parsed = validarImovel(body)
  if (parsed.erro) {
    res.status(400).json({ erro: parsed.erro })
    return
  }
  const v = parsed.value
  const rascunhoId = String(body.rascunhoId ?? '').trim()
  let rascunho = null
  if (rascunhoId) {
    if (!rascunhoIdValido(rascunhoId)) {
      res.status(400).json({ erro: 'Rascunho inválido.' })
      return
    }
    rascunho = getDb().prepare('SELECT * FROM rascunhos WHERE id = ?').get(rascunhoId)
    if (!rascunho) {
      res.status(404).json({ erro: 'Rascunho não encontrado.' })
      return
    }
    if (!rascunho.expira_em || rascunho.expira_em <= new Date().toISOString()) {
      if (rascunhoIdValido(rascunho.id)) {
        await apagarPasta(path.join(dataDir(), 'uploads', 'rascunhos', rascunho.id))
      }
      getDb().prepare('DELETE FROM rascunhos WHERE id = ?').run(rascunho.id)
      res.status(400).json({ erro: 'Rascunho expirado. Envie as fotos novamente.' })
      return
    }
  }

  const coords = await resolverCoordenadas(v)
  const id = inserirImovel(v, coords, req.colaborador.id)
  let fotos = []
  try {
    if (rascunho) {
      const movido = await moverRascunhoParaImovel(rascunho.id, id, rascunho.fotos)
      fotos = movido.urls
      getDb().prepare('UPDATE imoveis SET fotos = ? WHERE id = ?').run(JSON.stringify(fotos), id)
      getDb().prepare('DELETE FROM rascunhos WHERE id = ?').run(rascunho.id)
      await apagarPasta(movido.srcDir)
    } else {
      fotos = Array.isArray(v.fotos) ? v.fotos : []
      getDb().prepare('UPDATE imoveis SET fotos = ? WHERE id = ?').run(JSON.stringify(fotos), id)
    }
  } catch (err) {
    getDb().prepare('DELETE FROM imoveis WHERE id = ?').run(id)
    await apagarPasta(path.join(dataDir(), 'uploads', 'imoveis', String(id)))
    throw err
  }

  const row = getDb().prepare('SELECT * FROM imoveis WHERE id = ?').get(id)
  res.json(toPublicImovel(row))
}))

imoveisAdminRouter.put('/:id', asyncRoute(async (req, res) => {
  const id = idNumerico(req, res, NAO_ENCONTRADO)
  if (id == null) return
  const atual = getDb().prepare('SELECT * FROM imoveis WHERE id = ?').get(id)
  if (!atual) {
    res.status(404).json({ erro: NAO_ENCONTRADO })
    return
  }
  const merged = { ...toPublicImovel(atual) }
  for (const campo of CAMPOS_EDICAO) {
    if (req.body?.[campo] !== undefined) merged[campo] = req.body[campo]
  }
  const parsed = validarImovel(merged)
  if (parsed.erro) {
    res.status(400).json({ erro: parsed.erro })
    return
  }
  const v = parsed.value
  const fotos = v.fotos !== undefined ? v.fotos : parseJsonArray(atual.fotos)
  getDb().prepare(`
    UPDATE imoveis SET
      titulo = ?, finalidade = ?, tipo = ?, bairro = ?, cidade = ?, endereco = ?,
      lat = ?, lng = ?, preco = ?, condominio = ?, area = ?, quartos = ?,
      banheiros = ?, vagas = ?, descricao = ?, comodidades = ?, destaque = ?, fotos = ?
    WHERE id = ?
  `).run(
    v.titulo,
    v.finalidade,
    v.tipo,
    v.bairro,
    v.cidade,
    v.endereco,
    v.lat,
    v.lng,
    v.preco,
    v.condominio,
    v.area,
    v.quartos,
    v.banheiros,
    v.vagas,
    v.descricao,
    JSON.stringify(v.comodidades),
    v.destaque ? 1 : 0,
    JSON.stringify(fotos),
    id,
  )
  const row = getDb().prepare('SELECT * FROM imoveis WHERE id = ?').get(id)
  res.json(toPublicImovel(row))
}))

imoveisAdminRouter.delete('/:id', asyncRoute(async (req, res) => {
  const id = idNumerico(req, res, NAO_ENCONTRADO)
  if (id == null) return
  const info = getDb().prepare('DELETE FROM imoveis WHERE id = ?').run(id)
  if (!Number(info.changes)) {
    res.status(404).json({ erro: NAO_ENCONTRADO })
    return
  }
  await apagarPasta(path.join(dataDir(), 'uploads', 'imoveis', String(id)))
  res.json({ ok: true })
}))
