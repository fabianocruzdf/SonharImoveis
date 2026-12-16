/**
 * Floating property card: photo, details, nearby POIs, expand/restore/close.
 */

import { TIPOS_POI, agruparPois, formatarDistancia } from './pois.js'

function moeda(valor) {
  const n = Number(valor)
  if (!Number.isFinite(n)) return 'Sob consulta'
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function rotuloFinalidade(valor) {
  return valor === 'alugar' ? 'Alugar' : valor === 'comprar' ? 'Comprar' : valor
}

function rotuloTipo(valor) {
  if (valor === 'apartamento') return 'Apartamento'
  if (valor === 'casa') return 'Casa'
  return valor || ''
}

function resolverFoto(src) {
  if (!src) return ''
  if (/^(https?:|data:|blob:|\/)/.test(src)) return src
  return `/${String(src).replace(/^\.\//, '')}`
}

function fotosDe(imovel) {
  if (Array.isArray(imovel.fotos) && imovel.fotos.length) {
    return imovel.fotos.filter(Boolean).map(resolverFoto)
  }
  if (typeof imovel.fotos === 'string' && imovel.fotos) return [resolverFoto(imovel.fotos)]
  return []
}

function placeholderFoto() {
  return (
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
        <rect width="640" height="400" fill="#E8DCC7"/>
        <text x="320" y="208" text-anchor="middle" font-family="Montserrat, sans-serif" font-size="28" fill="#0B2340">Sonhar Imóveis</text>
      </svg>`
    )
  )
}

export function criarCardImovel({
  card,
  onAbrir,
  onFechar,
  onExpandir,
  onRestaurar
}) {
  const els = {
    foto: card.querySelector('#card-foto'),
    fotoPrev: card.querySelector('#card-foto-prev'),
    fotoNext: card.querySelector('#card-foto-next'),
    fotoIndice: card.querySelector('#card-foto-indice'),
    finalidade: card.querySelector('#card-finalidade'),
    tipo: card.querySelector('#card-tipo'),
    titulo: card.querySelector('#card-titulo'),
    endereco: card.querySelector('#card-endereco'),
    preco: card.querySelector('#card-preco'),
    condominio: card.querySelector('#card-condominio'),
    meta: card.querySelector('#card-meta'),
    descricao: card.querySelector('#card-descricao'),
    comodidades: card.querySelector('#card-comodidades'),
    poisStatus: card.querySelector('#card-pois-status'),
    poisLista: card.querySelector('#card-pois-lista'),
    btnExpandir: card.querySelector('#card-expandir'),
    btnRestaurar: card.querySelector('#card-restaurar'),
    btnFechar: card.querySelector('#card-fechar')
  }

  let imovelAtual = null
  let fotos = []
  let indiceFoto = 0
  let expandido = false

  function mostrarFoto() {
    const src = fotos[indiceFoto] || placeholderFoto()
    els.foto.src = src
    els.foto.alt = imovelAtual ? `Foto de ${imovelAtual.titulo}` : 'Foto do imóvel'
    const varias = fotos.length > 1
    els.fotoPrev.hidden = !varias
    els.fotoNext.hidden = !varias
    els.fotoIndice.hidden = !varias
    if (varias) els.fotoIndice.textContent = `${indiceFoto + 1} / ${fotos.length}`
  }

  function renderMeta(imovel) {
    const itens = [
      imovel.area ? `${imovel.area} m²` : null,
      Number.isFinite(Number(imovel.quartos)) ? `${imovel.quartos} quarto${imovel.quartos === 1 ? '' : 's'}` : null,
      Number.isFinite(Number(imovel.banheiros)) ? `${imovel.banheiros} banheiro${imovel.banheiros === 1 ? '' : 's'}` : null,
      Number.isFinite(Number(imovel.vagas)) ? `${imovel.vagas} vaga${imovel.vagas === 1 ? '' : 's'}` : null
    ].filter(Boolean)

    els.meta.innerHTML = itens.map((item) => `<li>${item}</li>`).join('')
  }

  function renderComodidades(imovel) {
    const lista = Array.isArray(imovel.comodidades) ? imovel.comodidades : []
    if (!lista.length) {
      els.comodidades.innerHTML = ''
      els.comodidades.hidden = true
      return
    }
    els.comodidades.hidden = false
    els.comodidades.innerHTML = lista.map((item) => `<li>${item}</li>`).join('')
  }

  function preencher(imovel) {
    imovelAtual = imovel
    fotos = fotosDe(imovel)
    indiceFoto = 0
    mostrarFoto()

    els.finalidade.textContent = rotuloFinalidade(imovel.finalidade)
    els.tipo.textContent = rotuloTipo(imovel.tipo)
    els.titulo.textContent = imovel.titulo || 'Imóvel'
    els.endereco.textContent = [imovel.endereco, imovel.bairro, imovel.cidade].filter(Boolean).join(' · ')

    const preco = moeda(imovel.preco)
    els.preco.textContent = imovel.finalidade === 'alugar' ? `${preco}/mês` : preco

    if (Number(imovel.condominio) > 0) {
      els.condominio.hidden = false
      els.condominio.textContent = `Condomínio ${moeda(imovel.condominio)}`
    } else {
      els.condominio.hidden = true
      els.condominio.textContent = ''
    }

    renderMeta(imovel)
    els.descricao.textContent = imovel.descricao || ''
    renderComodidades(imovel)
    definirPoisCarregando()
  }

  function definirPoisCarregando() {
    els.poisStatus.textContent = 'Buscando pontos próximos…'
    els.poisLista.innerHTML = ''
  }

  function definirPois(resultado) {
    const pois = resultado?.pois || []
    const fonte = resultado?.fonte
    const grupos = agruparPois(pois)

    if (!pois.length) {
      els.poisStatus.textContent = 'Nenhum ponto próximo encontrado neste raio.'
      els.poisLista.innerHTML = ''
      return
    }

    els.poisStatus.textContent =
      fonte === 'fallback'
        ? 'Pontos próximos (base local)'
        : 'Pontos próximos'

    els.poisLista.innerHTML = Object.entries(TIPOS_POI)
      .map(([tipo, meta]) => {
        const itens = (grupos[tipo] || []).slice(0, 4)
        if (!itens.length) return ''
        const lis = itens
          .map(
            (poi) =>
              `<li><span>${poi.nome}</span><strong>${formatarDistancia(poi.distancia)}</strong></li>`
          )
          .join('')
        return `<section class="card-pois__grupo"><h4>${meta.plural}</h4><ul>${lis}</ul></section>`
      })
      .join('')
  }

  function definirPoisErro() {
    els.poisStatus.textContent = 'Não foi possível carregar os pontos próximos.'
    els.poisLista.innerHTML = ''
  }

  function abrir(imovel) {
    preencher(imovel)
    card.hidden = false
    card.setAttribute('aria-hidden', 'false')
    document.body.classList.add('card-aberto')
    restaurar()
    onAbrir?.(imovel)
    els.btnFechar.focus()
  }

  function fechar() {
    if (card.hidden) return
    restaurar()
    card.hidden = true
    card.setAttribute('aria-hidden', 'true')
    document.body.classList.remove('card-aberto', 'card-expandido')
    imovelAtual = null
    onFechar?.()
  }

  function expandir() {
    if (card.hidden) return
    expandido = true
    card.classList.add('is-expanded')
    document.body.classList.add('card-expandido')
    els.btnExpandir.hidden = true
    els.btnRestaurar.hidden = false
    onExpandir?.()
  }

  function restaurar() {
    expandido = false
    card.classList.remove('is-expanded')
    document.body.classList.remove('card-expandido')
    els.btnExpandir.hidden = false
    els.btnRestaurar.hidden = true
    onRestaurar?.()
  }

  els.foto.addEventListener('error', () => {
    if (els.foto.src !== placeholderFoto()) els.foto.src = placeholderFoto()
  })

  els.fotoPrev.addEventListener('click', () => {
    if (!fotos.length) return
    indiceFoto = (indiceFoto - 1 + fotos.length) % fotos.length
    mostrarFoto()
  })

  els.fotoNext.addEventListener('click', () => {
    if (!fotos.length) return
    indiceFoto = (indiceFoto + 1) % fotos.length
    mostrarFoto()
  })

  els.btnExpandir.addEventListener('click', expandir)
  els.btnRestaurar.addEventListener('click', restaurar)
  els.btnFechar.addEventListener('click', fechar)

  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || card.hidden) return
    if (expandido) restaurar()
    else fechar()
  })

  return {
    abrir,
    fechar,
    expandir,
    restaurar,
    definirPois,
    definirPoisErro,
    definirPoisCarregando,
    estaAberto: () => !card.hidden,
    imovelAtual: () => imovelAtual
  }
}
