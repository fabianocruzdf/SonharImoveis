/**
 * Leaflet map for Zona Sul de Natal + Nova Parnamirim.
 * Markers are created only for portfolio properties.
 * Opening a property draws nearby POIs and curved connectors.
 */

import { TIPOS_POI, distanciaMetros, formatarDistancia, fotoDoPoi } from './pois.js'

export const CENTRO_MAPA = [-5.868, -35.21]
export const ZOOM_INICIAL = 13

export const LIMITES_AREA = [
  [-5.928, -35.258],
  [-5.812, -35.162]
]

const COR_OURO = '#D4A642'
const COR_MARINHA = '#0B2340'
const LIMITE_POIS_MAPA = 6
const PONTOS_CURVA = 20

function coordenada(valor) {
  if (valor == null || valor === '') return null
  const n = Number(valor)
  return Number.isFinite(n) ? n : null
}

function telaEstreita() {
  return window.innerWidth <= 900
}

function ponteiroComHover() {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

function escaparHtml(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function svg(conteudo) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${conteudo}</svg>`
}

const ICONES_POI = {
  escola: svg(
    '<path fill="currentColor" d="M12 3.2 2.4 8.4 12 13.6l7.4-4.1V16h1.8V8.4L12 3.2zM7.1 13.1v2.4c1.4.9 3.1 1.4 4.9 1.4s3.5-.5 4.9-1.4v-2.4L12 15.6 7.1 13.1z"/>'
  ),
  hospital: svg(
    '<path fill="currentColor" d="M10.2 3h3.6v7.2H21v3.6h-7.2V21h-3.6v-7.2H3v-3.6h7.2V3z"/>'
  ),
  posto: svg(
    '<path fill="currentColor" d="M6.2 21V5.4c0-.8.7-1.5 1.5-1.5h6.2c.8 0 1.5.7 1.5 1.5V11h1.1c.8 0 1.5.7 1.5 1.5V17a1.4 1.4 0 0 0 2.8 0v-4.8l-1.5-1.5 1.1-1.1 2.4 2.4V17a2.8 2.8 0 0 1-5.6.5v-3.6h-.7V21H6.2zm1.6-9.4h5.6V5.5H7.8v6.1z"/>'
  ),
  padaria: svg(
    '<path fill="currentColor" fill-rule="evenodd" d="M4.6 14.1C4.6 10.2 7.8 7.2 12 7.2s7.4 3 7.4 6.9v1.3c0 1.5-1.2 2.7-2.7 2.7H7.3c-1.5 0-2.7-1.2-2.7-2.7v-1.3zm2.3.2c.6-1.3 2.4-2.2 5.1-2.2s4.5.9 5.1 2.2H6.9z"/>'
  ),
  restaurante: svg(
    '<path fill="currentColor" d="M8 2.2v6.6c0 .8-.4 1.4-1 1.7V21.2H5.2V10.5c-.6-.3-1-.9-1-1.7V2.2H5.6v5.6h.9V2.2H8zm8.6 0c1.9 1.4 2.8 3.4 2.8 5.8 0 2.1-.8 3.5-2.1 4.1v9.1h-1.8v-9.1c-1.3-.6-2.1-2-2.1-4.1 0-2.4.9-4.4 2.8-5.8h.4z"/>'
  )
}

function iconeTipo(tipo) {
  return ICONES_POI[tipo] || ICONES_POI.escola
}

function criarIcone(L, selecionado) {
  return L.divIcon({
    className: `marcador-imovel${selecionado ? ' is-selected' : ''}`,
    html: '<span class="marcador-imovel__pin" aria-hidden="true"></span>',
    iconSize: [28, 38],
    iconAnchor: [14, 36],
    popupAnchor: [0, -32]
  })
}

function criarIconePoi(L, tipo) {
  return L.divIcon({
    className: 'marcador-poi',
    html: `<span class="marcador-poi__corpo">${iconeTipo(tipo)}</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    tooltipAnchor: [0, -18]
  })
}

function htmlTooltip(poi, fotoUrl) {
  const nome = escaparHtml(poi.nome || 'Ponto de interesse')
  const tipo = escaparHtml(TIPOS_POI[poi.tipo]?.label || 'Ponto de interesse')
  const distancia = formatarDistancia(poi.distancia)
  const meta = distancia ? `${tipo} · ${escaparHtml(distancia)}` : tipo
  const midia = fotoUrl
    ? `<img src="${escaparHtml(fotoUrl)}" alt="" />`
    : `<span class="poi-tooltip__icone">${iconeTipo(poi.tipo)}</span>`
  return `<div class="poi-tooltip__corpo">${midia}<strong>${nome}</strong><span class="poi-tooltip__meta">${meta}</span></div>`
}

function listaDePois(pois) {
  if (Array.isArray(pois)) return pois
  if (Array.isArray(pois?.pois)) return pois.pois
  return []
}

function escolherPoisContexto(pois, origem) {
  const lista = listaDePois(pois)
    .map((poi) => {
      const lat = Number(poi.lat)
      const lng = Number(poi.lng)
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
      const distancia = Number.isFinite(Number(poi.distancia))
        ? Number(poi.distancia)
        : distanciaMetros(origem.lat, origem.lng, lat, lng)
      return { ...poi, lat, lng, distancia }
    })
    .filter(Boolean)
    .sort((a, b) => a.distancia - b.distancia || String(a.nome).localeCompare(String(b.nome), 'pt'))

  const escolhidos = []
  const usados = new Set()

  for (const tipo of Object.keys(TIPOS_POI)) {
    const proximo = lista.find((poi) => poi.tipo === tipo)
    if (!proximo) continue
    escolhidos.push(proximo)
    usados.add(proximo)
  }

  for (const poi of lista) {
    if (escolhidos.length >= LIMITE_POIS_MAPA) break
    if (usados.has(poi)) continue
    escolhidos.push(poi)
    usados.add(poi)
  }

  return escolhidos.slice(0, LIMITE_POIS_MAPA)
}

function controleBezier(origem, destino, indice) {
  const dLat = destino.lat - origem.lat
  const dLng = destino.lng - origem.lng
  const comprimento = Math.hypot(dLat, dLng) || 1e-6
  const perpLat = -dLng / comprimento
  const perpLng = dLat / comprimento
  const sinal = indice % 2 === 0 ? 1 : -1
  const metros = Number.isFinite(destino.distancia) ? destino.distancia : comprimento * 111320
  const porIndice = 0.16 + indice * 0.045
  const porDistancia = (Math.min(metros, 1000) / 1000) * 0.12
  const fator = Math.min(porIndice + porDistancia, 0.62)
  const t = 0.42 + (indice % 3) * 0.08
  const amplitude = comprimento * fator * sinal
  return [
    origem.lat + dLat * t + perpLat * amplitude,
    origem.lng + dLng * t + perpLng * amplitude
  ]
}

function pontosBezier(origem, controle, destino) {
  const passos = PONTOS_CURVA - 1
  const pontos = []
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos
    const u = 1 - t
    pontos.push([
      u * u * origem[0] + 2 * u * t * controle[0] + t * t * destino[0],
      u * u * origem[1] + 2 * u * t * controle[1] + t * t * destino[1]
    ])
  }
  return pontos
}

function trianguloSeta(de, para, distanciaGraus) {
  const lat = para[0]
  const lng = para[1]
  const cos = Math.cos((lat * Math.PI) / 180) || 1
  const vy = para[0] - de[0]
  const vx = (para[1] - de[1]) * cos
  const len = Math.hypot(vx, vy) || 1e-9
  const uy = vy / len
  const ux = vx / len
  const tamanho = Math.min(Math.max(distanciaGraus * 0.075, 0.00008), 0.00026)
  const largura = tamanho * 0.7
  const baseY = -uy * tamanho
  const baseX = -ux * tamanho
  const perpY = ux
  const perpX = -uy
  return [
    [lat, lng],
    [lat + baseY + perpY * largura, lng + (baseX + perpX * largura) / cos],
    [lat + baseY - perpY * largura, lng + (baseX - perpX * largura) / cos]
  ]
}

function opcoesEnquadramentoContexto() {
  if (telaEstreita()) {
    const card = document.querySelector('#card-imovel')
    const altura = card && !card.hidden ? card.offsetHeight : Math.round(window.innerHeight * 0.42)
    const baixo = Math.min(Math.round(window.innerHeight * 0.62), Math.max(140, altura + 24))
    return {
      paddingTopLeft: [18, 16],
      paddingBottomRight: [18, baixo],
      maxZoom: 16,
      animate: true
    }
  }
  return {
    paddingTopLeft: [56, 40],
    paddingBottomRight: [420, 40],
    maxZoom: 16,
    animate: true
  }
}

export function criarMapa(L, elemento) {
  const mapa = L.map(elemento, {
    center: CENTRO_MAPA,
    zoom: ZOOM_INICIAL,
    zoomControl: false,
    attributionControl: true
  })

  L.control.zoom({ position: 'bottomright' }).addTo(mapa)

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(mapa)

  mapa.setView(CENTRO_MAPA, ZOOM_INICIAL)

  const camadaMarcadores = L.layerGroup().addTo(mapa)
  const camadaContexto = L.layerGroup().addTo(mapa)
  const marcadores = new Map()
  const idsVisiveis = new Set()
  let idSelecionado = null
  let onSelecionar = () => {}
  let contextoAtivo = false
  let idContexto = null
  let imovelContexto = null
  let pontosContexto = null
  let markerTooltipAberto = null

  function atualizarIcones() {
    for (const [id, marker] of marcadores) {
      const selecionado = id === idSelecionado
      marker.setIcon(criarIcone(L, selecionado))
      marker.setZIndexOffset(selecionado ? 800 : 0)
    }
  }

  function criarMarcadorImovel(imovel) {
    const lat = coordenada(imovel.lat)
    const lng = coordenada(imovel.lng)
    if (lat == null || lng == null) return null
    const marker = L.marker([lat, lng], {
      icon: criarIcone(L, imovel.id === idSelecionado),
      title: imovel.titulo,
      alt: imovel.titulo,
      keyboard: true,
      zIndexOffset: imovel.id === idSelecionado ? 800 : 0
    })
    marker.on('click', () => onSelecionar(imovel))
    return marker
  }

  function aplicarVisibilidadeContexto() {
    for (const [id, marker] of marcadores) {
      const manter = !contextoAtivo || id === idContexto
      const noMapa = camadaMarcadores.hasLayer(marker)
      if (manter && !noMapa) marker.addTo(camadaMarcadores)
      if (!manter && noMapa) camadaMarcadores.removeLayer(marker)
    }
  }

  function garantirMarcador(imovel) {
    if (marcadores.has(imovel.id)) return marcadores.get(imovel.id)
    const marker = criarMarcadorImovel(imovel)
    if (!marker) return null
    marcadores.set(imovel.id, marker)
    marker.addTo(camadaMarcadores)
    return marker
  }

  function definirMarcadores(imoveis) {
    camadaMarcadores.clearLayers()
    marcadores.clear()
    idsVisiveis.clear()

    for (const imovel of imoveis) {
      const marker = criarMarcadorImovel(imovel)
      if (!marker) continue
      marker.addTo(camadaMarcadores)
      marcadores.set(imovel.id, marker)
      idsVisiveis.add(imovel.id)
    }

    if (contextoAtivo) {
      if (imovelContexto) garantirMarcador(imovelContexto)
      aplicarVisibilidadeContexto()
      atualizarIcones()
    }
  }

  function selecionar(id) {
    idSelecionado = id
    atualizarIcones()
    const marker = marcadores.get(id)
    if (marker) {
      mapa.panTo(marker.getLatLng(), { animate: true })
    }
  }

  function limparSelecao() {
    idSelecionado = null
    atualizarIcones()
  }

  function aoSelecionar(callback) {
    onSelecionar = callback
  }

  function invalidar() {
    mapa.invalidateSize()
  }

  function enquadrarArea() {
    mapa.setView(CENTRO_MAPA, ZOOM_INICIAL)
  }

  function enquadrarImoveis(imoveis) {
    const pontos = imoveis
      .filter((imovel) => Number.isFinite(imovel.lat) && Number.isFinite(imovel.lng))
      .map((imovel) => [imovel.lat, imovel.lng])

    if (pontos.length === 1) {
      mapa.setView(pontos[0], 15)
      return
    }
    if (pontos.length > 1) {
      const pad = telaEstreita() ? [36, 36] : [72, 72]
      mapa.fitBounds(pontos, { padding: pad, maxZoom: 15 })
      return
    }
    enquadrarArea()
  }

  function enquadrarContexto(pontos) {
    const validos = (pontos || []).filter((ponto) => Number.isFinite(ponto[0]) && Number.isFinite(ponto[1]))
    if (!validos.length) return
    const bounds = validos.length === 1
      ? L.latLngBounds(
        [validos[0][0] - 0.003, validos[0][1] - 0.003],
        [validos[0][0] + 0.003, validos[0][1] + 0.003]
      )
      : L.latLngBounds(validos)
    mapa.invalidateSize({ pan: false })
    mapa.fitBounds(bounds, opcoesEnquadramentoContexto())
  }

  function fecharTooltip(marker) {
    if (!marker) return
    marker._poiFixo = false
    marker._poiPin = false
    if (marker.isTooltipOpen?.()) marker.closeTooltip()
    else if (markerTooltipAberto === marker) markerTooltipAberto = null
  }

  function abrirTooltip(marker, fixo) {
    if (markerTooltipAberto && markerTooltipAberto !== marker) fecharTooltip(markerTooltipAberto)
    marker._poiFixo = fixo
    marker._poiAberto = true
    markerTooltipAberto = marker
    if (!marker.isTooltipOpen()) marker.openTooltip()
  }

  function acompanharFoto(marker, poi) {
    const img = marker.getTooltip()?.getElement()?.querySelector('img')
    if (!img) return
    const atualizar = () => {
      if (marker.isTooltipOpen?.()) marker.getTooltip()?.update()
    }
    img.addEventListener('error', () => {
      if (!marker.isTooltipOpen?.()) return
      marker.setTooltipContent(htmlTooltip(poi, null))
    }, { once: true })
    if (img.complete && img.naturalWidth) atualizar()
    else img.addEventListener('load', atualizar, { once: true })
  }

  async function carregarFotoNoTooltip(marker, poi) {
    const geracao = (marker._poiGeracao || 0) + 1
    marker._poiGeracao = geracao
    let url = null
    try {
      url = await fotoDoPoi(poi)
    } catch {
      url = null
    }
    if (marker._poiGeracao !== geracao || !marker.isTooltipOpen?.()) return
    if (!url) return
    marker.setTooltipContent(htmlTooltip(poi, url))
    acompanharFoto(marker, poi)
  }

  function prepararTooltip(marker, poi) {
    const rotulo = TIPOS_POI[poi.tipo]?.label || 'Ponto de interesse'
    marker.bindTooltip(htmlTooltip(poi, null), {
      className: 'poi-tooltip',
      direction: 'top',
      opacity: 1,
      sticky: false,
      offset: [0, -6]
    })
    marker.off('mouseover')
    marker.off('mouseout')
    marker.off('click')

    marker.on('mouseover', () => {
      if (!ponteiroComHover()) return
      abrirTooltip(marker, false)
    })
    marker.on('mouseout', () => {
      if (!ponteiroComHover() || marker._poiFixo || marker._poiPin) return
      fecharTooltip(marker)
    })
    marker.on('click', (evento) => {
      const ponteiro = evento.originalEvent?.pointerType
      const toque = !ponteiroComHover() || ponteiro === 'touch'
      if (!toque) return
      // O toque dispara blur e fecha o tooltip antes deste click.
      // _poiPin sobrevive a esse fechamento para o segundo toque não reabrir.
      if (marker._poiPin) {
        marker._poiPin = false
        fecharTooltip(marker)
        return
      }
      marker._poiPin = true
      abrirTooltip(marker, true)
    })
    marker.on('tooltipopen', () => {
      markerTooltipAberto = marker
      void carregarFotoNoTooltip(marker, poi)
    })
    marker.on('tooltipclose', () => {
      marker._poiFixo = false
      marker._poiAberto = false
      marker._poiGeracao = (marker._poiGeracao || 0) + 1
      if (markerTooltipAberto === marker) markerTooltipAberto = null
    })
    marker.on('add', () => {
      const el = marker.getElement()
      if (!el) return
      el.setAttribute('aria-label', `${rotulo}: ${poi.nome || rotulo}`)
      // O blur do Leaflet fecha o tooltip no meio do toque, antes do click.
      const registros = el._leaflet_events || {}
      for (const id of Object.keys(registros)) {
        if (!id.startsWith('blur') || !registros[id]) continue
        el.removeEventListener('blur', registros[id], false)
        registros[id] = null
      }
      L.DomEvent.on(el, 'blur', () => {
        if (marker._poiFixo || marker._poiPin) return
        fecharTooltip(marker)
      })
    })
  }

  function desenharCurva(origem, poi, indice) {
    const controle = controleBezier(origem, poi, indice)
    const curva = pontosBezier(
      [origem.lat, origem.lng],
      controle,
      [poi.lat, poi.lng]
    )
    const distanciaGraus = Math.hypot(poi.lat - origem.lat, poi.lng - origem.lng)
    const indicePonta = Math.max(2, curva.length - 3)
    const indiceBase = Math.max(0, indicePonta - 3)

    L.polyline(curva.slice(0, indicePonta + 1), {
      className: 'curva-poi',
      color: COR_OURO,
      weight: 3,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
      smoothFactor: 0,
      interactive: false
    }).addTo(camadaContexto)

    L.polygon(trianguloSeta(curva[indiceBase], curva[indicePonta], distanciaGraus), {
      className: 'curva-poi-seta',
      color: COR_MARINHA,
      weight: 1,
      fillColor: COR_MARINHA,
      fillOpacity: 1,
      smoothFactor: 0,
      interactive: false
    }).addTo(camadaContexto)
  }

  function desenharPoi(poi, origem, indice) {
    const rotulo = TIPOS_POI[poi.tipo]?.label || 'Ponto de interesse'
    const marker = L.marker([poi.lat, poi.lng], {
      icon: criarIconePoi(L, poi.tipo),
      alt: `${rotulo}: ${poi.nome || rotulo}`,
      keyboard: true,
      autoPanOnFocus: false,
      zIndexOffset: 450
    })
    prepararTooltip(marker, poi)
    marker.addTo(camadaContexto)
    if ((poi.distancia ?? 0) >= 8) desenharCurva(origem, poi, indice)
  }

  function limparSobreposicao() {
    fecharTooltip(markerTooltipAberto)
    camadaContexto.clearLayers()
  }

  function mostrarContexto(imovel, pois) {
    const lat = coordenada(imovel?.lat)
    const lng = coordenada(imovel?.lng)
    if (!imovel || lat == null || lng == null) return

    limparSobreposicao()
    contextoAtivo = true
    imovelContexto = imovel
    idContexto = imovel.id
    idSelecionado = imovel.id

    const origem = { lat, lng }
    garantirMarcador(imovel)
    atualizarIcones()
    aplicarVisibilidadeContexto()

    const escolhidos = escolherPoisContexto(pois, origem)
    const pontos = [[lat, lng]]
    escolhidos.forEach((poi, indice) => {
      desenharPoi(poi, origem, indice)
      pontos.push([poi.lat, poi.lng])
    })

    pontosContexto = pontos
    enquadrarContexto(pontos)
  }

  function limparContexto() {
    limparSobreposicao()
    contextoAtivo = false
    idContexto = null
    imovelContexto = null
    pontosContexto = null

    for (const [id, marker] of [...marcadores]) {
      if (!idsVisiveis.has(id)) {
        camadaMarcadores.removeLayer(marker)
        marcadores.delete(id)
        continue
      }
      if (!camadaMarcadores.hasLayer(marker)) marker.addTo(camadaMarcadores)
    }
  }

  function aoRedimensionar() {
    invalidar()
    if (contextoAtivo && pontosContexto?.length) enquadrarContexto(pontosContexto)
  }

  window.addEventListener('resize', aoRedimensionar)

  return {
    mapa,
    definirMarcadores,
    selecionar,
    limparSelecao,
    aoSelecionar,
    invalidar,
    enquadrarImoveis,
    enquadrarArea,
    mostrarContexto,
    limparContexto
  }
}
