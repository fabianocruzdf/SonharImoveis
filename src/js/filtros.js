/**
 * Left filter panel: read values, apply on Buscar, collapse/reopen.
 */

export const BAIRROS = [
  'Lagoa Nova',
  'Nova Descoberta',
  'Candelária',
  'Capim Macio',
  'Pitimbu',
  'Neópolis',
  'Ponta Negra',
  'Nova Parnamirim'
]

export const TIPOS_PONTO = [
  { value: 'escola', label: 'Escola' },
  { value: 'hospital', label: 'Hospitais' },
  { value: 'posto', label: 'Postos de gasolina' },
  { value: 'padaria', label: 'Padarias' },
  { value: 'restaurante', label: 'Restaurantes' }
]

function normalizarTexto(valor) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
}

function numeroOuNulo(valor) {
  if (valor === '' || valor === null || valor === undefined) return null
  const n = Number(valor)
  return Number.isFinite(n) ? n : null
}

function valoresMarcados(form, name) {
  return [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((el) => el.value)
}

export function lerFiltros(form) {
  const dados = new FormData(form)
  return {
    finalidades: valoresMarcados(form, 'finalidade'),
    tipos: valoresMarcados(form, 'tipo'),
    bairros: valoresMarcados(form, 'bairro'),
    pontos: valoresMarcados(form, 'ponto'),
    precoMin: numeroOuNulo(dados.get('precoMin')),
    precoMax: numeroOuNulo(dados.get('precoMax')),
    quartosMin: numeroOuNulo(dados.get('quartosMin')),
    quartosMax: numeroOuNulo(dados.get('quartosMax')),
    vagasMin: numeroOuNulo(dados.get('vagasMin'))
  }
}

export function filtrarImoveis(imoveis, filtros) {
  const bairrosNorm = filtros.bairros.map(normalizarTexto)

  return imoveis.filter((imovel) => {
    if (filtros.finalidades.length && !filtros.finalidades.includes(imovel.finalidade)) {
      return false
    }
    if (filtros.tipos.length && !filtros.tipos.includes(imovel.tipo)) {
      return false
    }
    if (bairrosNorm.length && !bairrosNorm.includes(normalizarTexto(imovel.bairro))) {
      return false
    }
    if (filtros.precoMin !== null && Number(imovel.preco) < filtros.precoMin) return false
    if (filtros.precoMax !== null && Number(imovel.preco) > filtros.precoMax) return false
    if (filtros.quartosMin !== null && Number(imovel.quartos) < filtros.quartosMin) return false
    if (filtros.quartosMax !== null && Number(imovel.quartos) > filtros.quartosMax) return false
    if (filtros.vagasMin !== null && Number(imovel.vagas) < filtros.vagasMin) return false
    return true
  })
}

export function criarPainelFiltros({ painel, botaoReabrir, onBuscar }) {
  const form = painel.querySelector('#form-filtros')
  const status = painel.querySelector('#filtros-status')

  function setStatus(texto) {
    if (status) status.textContent = texto || ''
  }

  function colapsar() {
    document.body.classList.add('filtros-colapsados')
    painel.setAttribute('aria-hidden', 'true')
    if (botaoReabrir) botaoReabrir.hidden = false
  }

  function expandir() {
    document.body.classList.remove('filtros-colapsados')
    painel.setAttribute('aria-hidden', 'false')
    if (botaoReabrir) botaoReabrir.hidden = true
  }

  function estaColapsado() {
    return document.body.classList.contains('filtros-colapsados')
  }

  form.addEventListener('submit', (evento) => {
    evento.preventDefault()
    onBuscar(lerFiltros(form))
  })

  if (botaoReabrir) {
    botaoReabrir.addEventListener('click', () => expandir())
  }

  expandir()

  return {
    form,
    ler: () => lerFiltros(form),
    setStatus,
    colapsar,
    expandir,
    estaColapsado
  }
}

const CAMPOS_DA_URL = ['finalidade', 'tipo', 'bairro']

function valoresDoParametro(params, nome) {
  const valores = []
  for (const parte of params.getAll(nome)) {
    for (const item of String(parte).split(',')) {
      const valor = item.trim()
      if (valor) valores.push(valor)
    }
  }
  return valores
}

function imovelIdDaUrl(params) {
  const bruto = params.get('imovel')
  if (bruto === null || String(bruto).trim() === '') return null
  const numero = Number(String(bruto).trim())
  return Number.isFinite(numero) ? numero : null
}

/**
 * Marca finalidade, tipo e bairro a partir da query string.
 * Não envia o formulário. Retorna o id numérico de ?imovel=, ou null.
 */
export function aplicarParametrosDaUrl(form, search = window.location.search) {
  const params = new URLSearchParams(typeof search === 'string' ? search : '')

  if (form && typeof form.querySelectorAll === 'function') {
    for (const nome of CAMPOS_DA_URL) {
      if (!params.has(nome)) continue
      const aceitos = new Set(valoresDoParametro(params, nome))
      const inputs = form.querySelectorAll(`input[name="${nome}"]`)
      for (const input of inputs) {
        if (input.type !== 'checkbox' && input.type !== 'radio') continue
        input.checked = aceitos.has(input.value)
      }
    }
  }

  return { imovelId: imovelIdDaUrl(params) }
}
