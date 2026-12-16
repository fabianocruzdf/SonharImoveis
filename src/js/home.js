/**
 * Home: busca, números da carteira, destaques e bairros.
 */

import { BAIRROS } from './filtros.js'

const formBusca = document.querySelector('#busca-home')
const statImoveis = document.querySelector('#stat-imoveis')
const statBairros = document.querySelector('#stat-bairros')
const listaDestaques = document.querySelector('#lista-destaques')
const avisoDestaques = document.querySelector('#destaques-vazio')
const listaBairros = document.querySelector('#lista-bairros')

function moeda(valor) {
  const n = Number(valor)
  if (!Number.isFinite(n)) return 'Sob consulta'
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatarPreco(imovel) {
  const valor = moeda(imovel.preco)
  if (valor === 'Sob consulta') return valor
  return imovel.finalidade === 'alugar' ? `${valor}/mês` : valor
}

function rotuloFinalidade(valor) {
  if (valor === 'alugar') return 'Alugar'
  if (valor === 'comprar') return 'Comprar'
  return valor || ''
}

function textoQuartos(valor) {
  const n = Number(valor)
  if (!Number.isFinite(n)) return ''
  return `${n} quarto${n === 1 ? '' : 's'}`
}

function resolverFoto(src) {
  if (!src) return ''
  const limpo = String(src).trim()
  if (/^(https?:|\/)/.test(limpo)) return limpo
  if (limpo.startsWith('./')) return `/${limpo.slice(2)}`
  return ''
}

function primeiraFoto(imovel) {
  if (!imovel) return ''
  const fotos = imovel.fotos
  if (Array.isArray(fotos)) {
    for (const foto of fotos) {
      const url = resolverFoto(foto)
      if (url) return url
    }
    return ''
  }
  return resolverFoto(fotos)
}

function criar(tag, className, texto) {
  const el = document.createElement(tag)
  if (className) el.className = className
  if (texto != null) el.textContent = texto
  return el
}

function anexarFoto(moldura, src) {
  if (!src) return
  const img = document.createElement('img')
  img.src = src
  img.alt = ''
  img.loading = 'lazy'
  img.decoding = 'async'
  img.addEventListener('error', () => img.remove())
  moldura.append(img)
}

async function carregarJson(caminhos) {
  for (const caminho of caminhos) {
    try {
      const resposta = await fetch(caminho)
      if (!resposta.ok) continue
      return await resposta.json()
    } catch {
      // tenta o próximo caminho
    }
  }
  return null
}

async function carregarImoveis() {
  const glob = import.meta.glob('../data/imoveis.json')
  const loader = glob['../data/imoveis.json']
  if (loader) {
    try {
      const mod = await loader()
      const dados = mod?.default ?? mod
      if (Array.isArray(dados)) return dados
    } catch {
      // dataset ainda pode não existir
    }
  }

  const dados = await carregarJson([
    '/src/data/imoveis.json',
    './src/data/imoveis.json',
    '/data/imoveis.json'
  ])
  return Array.isArray(dados) ? dados : []
}

function urlDaBusca(campos) {
  const partes = []
  for (const [chave, valor] of Object.entries(campos)) {
    const texto = String(valor || '').trim()
    if (!texto) continue
    partes.push(`${encodeURIComponent(chave)}=${encodeURIComponent(texto)}`)
  }
  return partes.length ? `/imoveis?${partes.join('&')}` : '/imoveis'
}

function prepararBusca() {
  if (!formBusca) return
  formBusca.addEventListener('submit', (evento) => {
    evento.preventDefault()
    const dados = new FormData(formBusca)
    window.location.href = urlDaBusca({
      finalidade: dados.get('finalidade'),
      tipo: dados.get('tipo'),
      bairro: dados.get('bairro')
    })
  })
}

function preencherEstatisticas(imoveis) {
  const bairros = new Set(
    imoveis.map((imovel) => String(imovel.bairro || '').trim()).filter(Boolean)
  )
  if (statImoveis) statImoveis.textContent = String(imoveis.length)
  if (statBairros) statBairros.textContent = String(bairros.size)
}

function criarCardDestaque(imovel) {
  const item = document.createElement('li')
  const link = document.createElement('a')
  link.className = 'destaque-card'
  link.href = `/imoveis?imovel=${encodeURIComponent(imovel.id)}`

  const foto = criar('span', 'destaque-foto')
  anexarFoto(foto, primeiraFoto(imovel))
  const finalidade = rotuloFinalidade(imovel.finalidade)
  if (finalidade) {
    const selo = criar(
      'span',
      `selo selo-${imovel.finalidade === 'comprar' ? 'comprar' : 'alugar'}`,
      finalidade
    )
    foto.append(selo)
  }

  const corpo = criar('span', 'destaque-corpo')
  corpo.append(criar('h3', '', imovel.titulo || 'Imóvel'))
  corpo.append(criar('p', 'destaque-bairro', imovel.bairro || ''))

  const specs = [Number(imovel.area) > 0 ? `${imovel.area} m²` : '', textoQuartos(imovel.quartos)]
    .filter(Boolean)
    .join(' · ')
  if (specs) corpo.append(criar('p', 'destaque-meta', specs))
  corpo.append(criar('p', 'destaque-preco', formatarPreco(imovel)))

  link.append(foto, corpo)
  item.append(link)
  return item
}

function renderDestaques(imoveis) {
  if (!listaDestaques) return
  const destaques = imoveis.filter((imovel) => imovel.destaque === true)
  const frag = document.createDocumentFragment()
  for (const imovel of destaques) frag.append(criarCardDestaque(imovel))
  listaDestaques.replaceChildren(frag)
  if (avisoDestaques) avisoDestaques.hidden = destaques.length > 0
}

function criarCardBairro(nome, imoveis) {
  const doBairro = imoveis.filter((imovel) => imovel.bairro === nome)
  const item = document.createElement('li')
  const link = document.createElement('a')
  link.className = 'bairro-card'
  link.href = `/imoveis?bairro=${encodeURIComponent(nome)}`

  const foto = criar('span', 'bairro-foto')
  anexarFoto(foto, primeiraFoto(doBairro[0]))

  const info = criar('span', 'bairro-info')
  info.append(criar('h3', '', nome))
  const total = doBairro.length
  info.append(criar('p', '', total === 1 ? '1 imóvel' : `${total} imóveis`))

  link.append(foto, info)
  item.append(link)
  return item
}

function renderBairros(imoveis) {
  if (!listaBairros) return
  const frag = document.createDocumentFragment()
  for (const nome of BAIRROS) frag.append(criarCardBairro(nome, imoveis))
  listaBairros.replaceChildren(frag)
}

function prepararTrilho() {
  if (!listaDestaques) return
  listaDestaques.addEventListener('keydown', (evento) => {
    if (evento.target !== listaDestaques) return
    if (evento.key !== 'ArrowRight' && evento.key !== 'ArrowLeft') return
    evento.preventDefault()
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const delta = evento.key === 'ArrowRight' ? 320 : -320
    listaDestaques.scrollBy({ left: delta, behavior: reduzir ? 'auto' : 'smooth' })
  })
}

async function iniciar() {
  prepararBusca()
  prepararTrilho()
  let imoveis = []
  try {
    imoveis = await carregarImoveis()
  } catch {
    imoveis = []
  }
  if (!Array.isArray(imoveis)) imoveis = []
  preencherEstatisticas(imoveis)
  renderDestaques(imoveis)
  renderBairros(imoveis)
}

iniciar()
