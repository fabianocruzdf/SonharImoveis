import { copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { dataDir } from './db.js'
import { HttpError } from './http.js'
import { parseJsonArray } from './shape.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

let logoBuffer
let logoPronto = false
let logoAvisado = false

function carregarLogo() {
  if (logoPronto) return logoBuffer
  logoPronto = true
  const candidatos = [
    path.resolve(process.cwd(), 'public/assets/brand/logo-claro.png'),
    path.resolve(process.cwd(), 'dist/assets/brand/logo-claro.png'),
  ]
  for (const arquivo of candidatos) {
    if (existsSync(arquivo)) {
      logoBuffer = readFileSync(arquivo)
      return logoBuffer
    }
  }
  if (!logoAvisado) {
    logoAvisado = true
    console.warn('Logo claro não encontrado; as fotos serão salvas sem marca d\'água.')
  }
  return null
}

async function logoNaFaixa(logo, larguraDesejada, limiteL, limiteA) {
  let logoWidth = Math.max(1, Math.min(larguraDesejada, limiteL))
  let logoBuf = await sharp(logo).resize({ width: logoWidth }).png().toBuffer()
  let meta = await sharp(logoBuf).metadata()
  let logoH = meta.height || 1
  let innerX = Math.max(1, Math.round(logoWidth * 0.08))
  let innerY = Math.max(1, Math.round(logoH * 0.16))
  let bandW = logoWidth + innerX * 2
  let bandH = logoH + innerY * 2

  if (bandW > limiteL || bandH > limiteA) {
    const escala = Math.min(limiteL / bandW, limiteA / bandH)
    logoWidth = Math.max(1, Math.floor(logoWidth * escala))
    logoBuf = await sharp(logo).resize({ width: logoWidth }).png().toBuffer()
    meta = await sharp(logoBuf).metadata()
    logoH = meta.height || 1
    innerX = Math.max(1, Math.round(logoWidth * 0.08))
    innerY = Math.max(1, Math.round(logoH * 0.16))
    bandW = logoWidth + innerX * 2
    bandH = logoH + innerY * 2
  }

  return { logoBuf, logoH, innerX, innerY, bandW, bandH }
}

async function aplicarMarca(clean, width, height) {
  const logo = carregarLogo()
  if (!logo) return clean

  const pad = Math.max(1, Math.round(width * 0.03))
  const limiteL = Math.max(1, width - pad * 2)
  const limiteA = Math.max(1, height - pad * 2)
  const marca = await logoNaFaixa(logo, Math.max(1, Math.round(width * 0.22)), limiteL, limiteA)

  if (marca.bandW > width || marca.bandH > height) return clean

  let left = width - pad - marca.bandW
  let top = height - pad - marca.bandH
  if (left < 0) left = 0
  if (top < 0) top = 0
  if (left + marca.bandW > width) left = Math.max(0, width - marca.bandW)
  if (top + marca.bandH > height) top = Math.max(0, height - marca.bandH)
  const raio = Math.max(2, Math.round(marca.bandH * 0.18))
  const faixa = Buffer.from(
    `<svg width="${marca.bandW}" height="${marca.bandH}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" rx="${raio}" fill="rgba(11,35,64,0.62)"/></svg>`,
  )

  return sharp(clean)
    .composite([
      { input: faixa, left, top },
      { input: marca.logoBuf, left: left + marca.innerX, top: top + marca.innerY },
    ])
    .jpeg({ quality: 82 })
    .toBuffer()
}

export async function prepararFoto(input) {
  let resized
  try {
    resized = await sharp(input, { failOn: 'none' })
      .rotate()
      .resize({ width: 1600, withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer({ resolveWithObject: true })
  } catch {
    throw new HttpError(400, 'Não foi possível processar uma das fotos. Envie imagens JPG, PNG ou WebP.')
  }

  const clean = resized.data
  const width = resized.info.width || 1
  const height = resized.info.height || 1
  let marked
  try {
    marked = await aplicarMarca(clean, width, height)
  } catch {
    throw new HttpError(400, 'Não foi possível aplicar a marca d\'água em uma das fotos.')
  }
  return { clean, marked }
}

export function rascunhoIdValido(id) {
  return UUID_RE.test(String(id || ''))
}

export function assertRascunhoId(id) {
  if (!rascunhoIdValido(id)) {
    throw new HttpError(400, 'Rascunho inválido.')
  }
}

export async function salvarFotosRascunho(rascunhoId, files) {
  assertRascunhoId(rascunhoId)
  const dir = path.join(dataDir(), 'uploads', 'rascunhos', rascunhoId)
  await mkdir(dir, { recursive: true })
  const urls = []
  const paraIa = []
  let n = 1
  for (const file of files) {
    const { clean, marked } = await prepararFoto(file.buffer)
    const nome = `${n}.jpg`
    await writeFile(path.join(dir, nome), marked)
    urls.push(`/uploads/rascunhos/${rascunhoId}/${nome}`)
    if (paraIa.length < 4) paraIa.push(clean)
    n += 1
  }
  return { urls, paraIa, dir }
}

export async function moverRascunhoParaImovel(rascunhoId, imovelId, fotosJson) {
  assertRascunhoId(rascunhoId)
  const srcDir = path.join(dataDir(), 'uploads', 'rascunhos', rascunhoId)
  const destDir = path.join(dataDir(), 'uploads', 'imoveis', String(imovelId))
  await mkdir(destDir, { recursive: true })

  let nomes = parseJsonArray(fotosJson)
    .map((url) => path.basename(url))
    .filter((nome) => /^\d+\.jpg$/.test(nome))

  if (!nomes.length) {
    const entradas = await readdir(srcDir).catch(() => [])
    nomes = entradas
      .filter((nome) => /^\d+\.jpg$/.test(nome))
      .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10))
  }

  const urls = []
  for (const nome of nomes) {
    await copyFile(path.join(srcDir, nome), path.join(destDir, nome))
    urls.push(`/uploads/imoveis/${imovelId}/${nome}`)
  }
  return { urls, srcDir, destDir }
}

export async function apagarPasta(dir) {
  if (!dir) return
  await rm(dir, { recursive: true, force: true })
}
