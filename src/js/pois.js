/**
 * Nearby points of interest for Sonhar Imóveis.
 * Live Overpass queries with timeout, then pois-fallback.json.
 */

export const RAIO_FILTRO_M = 800
export const RAIO_CARD_M = 1000
export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'
export const OVERPASS_TIMEOUT_MS = 3500

export const TIPOS_POI = {
  escola: { label: 'Escola', plural: 'Escolas' },
  hospital: { label: 'Hospital', plural: 'Hospitais' },
  posto: { label: 'Posto de gasolina', plural: 'Postos de gasolina' },
  padaria: { label: 'Padaria', plural: 'Padarias' },
  restaurante: { label: 'Restaurante', plural: 'Restaurantes' }
}

const AREA_BBOX = {
  south: -5.96,
  west: -35.30,
  north: -5.80,
  east: -35.14
}

const cacheArea = new Map()
const cachePonto = new Map()
let fallbackCache = null
let overpassIndisponivel = false

export function distanciaMetros(lat1, lng1, lat2, lng2) {
  const R = 6371000
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function formatarDistancia(metros) {
  if (!Number.isFinite(metros)) return ''
  if (metros < 1000) return `${Math.round(metros)} m`
  return `${(metros / 1000).toFixed(1).replace('.', ',')} km`
}

function chavePonto(lat, lng, raio, tipos) {
  return `${Number(lat).toFixed(5)},${Number(lng).toFixed(5)},${raio},${tipos.slice().sort().join('|')}`
}

function tiposValidos(tipos) {
  const lista = Array.isArray(tipos) && tipos.length ? tipos : Object.keys(TIPOS_POI)
  return lista.filter((tipo) => TIPOS_POI[tipo])
}

function seletorOverpass(tipo) {
  switch (tipo) {
    case 'escola':
      return ['nwr["amenity"="school"]', 'nwr["amenity"="kindergarten"]']
    case 'hospital':
      return ['nwr["amenity"="hospital"]', 'nwr["amenity"="clinic"]']
    case 'posto':
      return ['nwr["amenity"="fuel"]']
    case 'padaria':
      return ['nwr["shop"="bakery"]']
    case 'restaurante':
      return ['nwr["amenity"="restaurant"]']
    default:
      return []
  }
}

function queryAround(lat, lng, raio, tipos) {
  const partes = tipos.flatMap((tipo) =>
    seletorOverpass(tipo).map((sel) => `  ${sel}(around:${Math.round(raio)},${lat},${lng});`)
  )
  return `[out:json][timeout:12];\n(\n${partes.join('\n')}\n);\nout center tags;`
}

function queryBbox(tipos) {
  const { south, west, north, east } = AREA_BBOX
  const bbox = `${south},${west},${north},${east}`
  const partes = tipos.flatMap((tipo) =>
    seletorOverpass(tipo).map((sel) => `  ${sel}(${bbox});`)
  )
  return `[out:json][timeout:20];\n(\n${partes.join('\n')}\n);\nout center tags;`
}

function tipoDoElemento(tags = {}) {
  const amenity = String(tags.amenity || '').toLowerCase()
  const shop = String(tags.shop || '').toLowerCase()
  if (amenity === 'school' || amenity === 'kindergarten') return 'escola'
  if (amenity === 'hospital' || amenity === 'clinic') return 'hospital'
  if (amenity === 'fuel') return 'posto'
  if (shop === 'bakery') return 'padaria'
  if (amenity === 'restaurant') return 'restaurante'
  return null
}

function nomeDoElemento(tags = {}, tipo) {
  const nome = tags.name || tags['name:pt'] || tags.brand || tags.operator
  if (nome) return String(nome)
  return TIPOS_POI[tipo]?.label || 'Ponto de interesse'
}

function coordsDoElemento(el) {
  if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) {
    return { lat: el.lat, lng: el.lon }
  }
  if (el.center && Number.isFinite(el.center.lat) && Number.isFinite(el.center.lon)) {
    return { lat: el.center.lat, lng: el.center.lon }
  }
  return null
}

function textoTag(valor) {
  const texto = String(valor || '').trim()
  return texto
}

function urlHttp(valor) {
  const texto = textoTag(valor)
  if (/^https?:\/\//i.test(texto)) return texto
  return ''
}

function anexarMidia(poi, origem = {}) {
  const image = urlHttp(origem.image)
  const commons = textoTag(origem.wikimedia_commons)
  const wikimedia = textoTag(origem.wikimedia)
  const wikipedia = textoTag(origem.wikipedia)
  if (image) poi.image = image
  if (commons) poi.wikimedia_commons = commons
  if (wikimedia) poi.wikimedia = wikimedia
  if (wikipedia) poi.wikipedia = wikipedia
  return poi
}

function normalizarOverpass(payload) {
  const elementos = Array.isArray(payload?.elements) ? payload.elements : []
  const vistos = new Set()
  const saida = []

  for (const el of elementos) {
    const tipo = tipoDoElemento(el.tags)
    const coords = coordsDoElemento(el)
    if (!tipo || !coords) continue
    const nome = nomeDoElemento(el.tags, tipo)
    const chave = `${tipo}|${coords.lat.toFixed(5)}|${coords.lng.toFixed(5)}|${nome}`
    if (vistos.has(chave)) continue
    vistos.add(chave)
    saida.push(anexarMidia({
      nome,
      tipo,
      lat: coords.lat,
      lng: coords.lng
    }, el.tags || {}))
  }

  return saida
}

async function lerJsonOverpass(resposta) {
  if (!resposta.ok) {
    throw new Error(`Overpass HTTP ${resposta.status}`)
  }
  const texto = await resposta.text()
  try {
    return JSON.parse(texto)
  } catch {
    throw new Error('Overpass não retornou JSON')
  }
}

async function consultarOverpassUmaVez(query, signal) {
  try {
    const resposta = await fetch(OVERPASS_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8'
      },
      body: `data=${encodeURIComponent(query)}`,
      signal
    })
    return await lerJsonOverpass(resposta)
  } catch (erroPost) {
    const url = `${OVERPASS_URL}?data=${encodeURIComponent(query)}`
    const resposta = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal
    })
    try {
      return await lerJsonOverpass(resposta)
    } catch {
      throw erroPost
    }
  }
}

async function consultarOverpass(query) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS)

  try {
    return await consultarOverpassUmaVez(query, controller.signal)
  } finally {
    clearTimeout(timer)
  }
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

export async function carregarFallbackPois() {
  if (fallbackCache?.length) return fallbackCache

  const glob = import.meta.glob('../data/pois-fallback.json')
  const loader = glob['../data/pois-fallback.json']
  if (loader) {
    try {
      const mod = await loader()
      const dados = mod?.default ?? mod
      const normalizados = normalizarFallback(dados)
      if (normalizados.length) {
        fallbackCache = normalizados
        return fallbackCache
      }
    } catch {
      // arquivo ainda pode não existir
    }
  }

  const dados = await carregarJson([
    '/src/data/pois-fallback.json',
    './src/data/pois-fallback.json',
    '/data/pois-fallback.json'
  ])

  const normalizados = normalizarFallback(dados)
  if (normalizados.length) fallbackCache = normalizados
  return normalizados
}

function normalizarFallback(dados) {
  const lista = Array.isArray(dados) ? dados : Array.isArray(dados?.pois) ? dados.pois : []
  return lista
    .map((poi) => anexarMidia({
      nome: poi.nome || poi.name || TIPOS_POI[poi.tipo]?.label || 'Ponto de interesse',
      tipo: poi.tipo,
      lat: Number(poi.lat),
      lng: Number(poi.lng ?? poi.lon)
    }, poi))
    .filter((poi) => TIPOS_POI[poi.tipo] && Number.isFinite(poi.lat) && Number.isFinite(poi.lng))
}

function filtrarPorTipo(pois, tipos) {
  const conjunto = new Set(tipos)
  return pois.filter((poi) => conjunto.has(poi.tipo) && Number.isFinite(poi.lat) && Number.isFinite(poi.lng))
}

function comDistancia(pois, lat, lng, raio) {
  return pois
    .map((poi) => ({
      ...poi,
      distancia: distanciaMetros(lat, lng, poi.lat, poi.lng)
    }))
    .filter((poi) => poi.distancia <= raio)
    .sort((a, b) => a.distancia - b.distancia)
}

export async function buscarPoisDaArea(tipos) {
  const tiposOk = tiposValidos(tipos)
  const chave = tiposOk.slice().sort().join('|')
  if (cacheArea.has(chave)) return cacheArea.get(chave)

  const pendente = (async () => {
    if (!overpassIndisponivel) {
      try {
        const payload = await consultarOverpass(queryBbox(tiposOk))
        const pois = filtrarPorTipo(normalizarOverpass(payload), tiposOk)
        if (pois.length) return { pois, fonte: 'overpass' }
      } catch {
        overpassIndisponivel = true
      }
    }

    const fallback = filtrarPorTipo(await carregarFallbackPois(), tiposOk)
    return { pois: fallback, fonte: 'fallback' }
  })()

  cacheArea.set(chave, pendente)
  const resultado = await pendente
  if (!resultado.pois.length) cacheArea.delete(chave)
  return resultado
}

export async function buscarPoisProximos(lat, lng, opcoes = {}) {
  const raio = Number(opcoes.raio) || RAIO_CARD_M
  const tiposOk = tiposValidos(opcoes.tipos)
  const chave = chavePonto(lat, lng, raio, tiposOk)
  if (cachePonto.has(chave)) return cachePonto.get(chave)

  const pendente = (async () => {
    if (!overpassIndisponivel) {
      try {
        const payload = await consultarOverpass(queryAround(lat, lng, raio, tiposOk))
        const pois = comDistancia(filtrarPorTipo(normalizarOverpass(payload), tiposOk), lat, lng, raio)
        if (pois.length) return { pois, fonte: 'overpass' }
      } catch {
        overpassIndisponivel = true
      }
    }

    const fallback = comDistancia(
      filtrarPorTipo(await carregarFallbackPois(), tiposOk),
      lat,
      lng,
      raio
    )
    return { pois: fallback, fonte: 'fallback' }
  })()

  cachePonto.set(chave, pendente)
  const resultado = await pendente
  if (!resultado.pois.length) cachePonto.delete(chave)
  return resultado
}

export function imovelTemPois(imovel, pois, tipos, raio = RAIO_FILTRO_M) {
  if (!tipos.length) return true
  return tipos.every((tipo) =>
    pois.some(
      (poi) =>
        poi.tipo === tipo &&
        distanciaMetros(imovel.lat, imovel.lng, poi.lat, poi.lng) <= raio
    )
  )
}

const cacheFotos = new Map()

function chaveFoto(poi) {
  const lat = Number(poi?.lat)
  const lng = Number(poi?.lng)
  const latTxt = Number.isFinite(lat) ? lat.toFixed(5) : 'na'
  const lngTxt = Number.isFinite(lng) ? lng.toFixed(5) : 'na'
  return `${poi?.tipo || ''}|${latTxt}|${lngTxt}|${poi?.nome || ''}`
}

function promoverHttps(url) {
  const texto = String(url || '').trim()
  if (/^https:\/\//i.test(texto)) return texto
  if (/^http:\/\//i.test(texto)) return `https://${texto.slice(7)}`
  return ''
}

function urlImagemDireta(valor) {
  const texto = String(valor || '').trim()
  if (!texto) return ''
  const paginaCommons = texto.match(/commons\.wikimedia\.org\/wiki\/(?:File|Image|Arquivo):([^#?]+)/i)
  if (paginaCommons) {
    try {
      return urlArquivoCommons(decodeURIComponent(paginaCommons[1]))
    } catch {
      return urlArquivoCommons(paginaCommons[1])
    }
  }
  return promoverHttps(texto)
}

function urlArquivoCommons(valor) {
  let nome = String(valor || '').trim()
  if (!nome) return ''
  nome = nome.replace(/^https?:\/\/commons\.wikimedia\.org\/wiki\//i, '')
  nome = nome.replace(/^Special:FilePath\//i, '')
  if (/^(category|categoria):/i.test(nome)) return ''
  nome = nome.replace(/^(file|image|arquivo|ficheiro|datei):/i, '')
  try {
    nome = decodeURIComponent(nome)
  } catch {
    // mantém o texto original
  }
  nome = nome.trim()
  if (!nome || /^(category|categoria):/i.test(nome)) return ''
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(nome)}?width=320`
}

function analisarWikipedia(valor) {
  const texto = String(valor || '').trim()
  if (!texto) return null

  const pagina = texto.match(/^https?:\/\/([a-z-]{2,12})\.wikipedia\.org\/wiki\/([^#?]+)/i)
  if (pagina) {
    let titulo = pagina[2]
    try {
      titulo = decodeURIComponent(titulo)
    } catch {
      return null
    }
    titulo = titulo.replace(/ /g, '_').trim()
    if (!titulo) return null
    return { lang: pagina[1].toLowerCase(), titulo }
  }

  const prefixo = texto.match(/^([a-z]{2,3}):(.+)$/i)
  if (prefixo) {
    const titulo = prefixo[2].trim().replace(/ /g, '_')
    if (!titulo) return null
    return { lang: prefixo[1].toLowerCase(), titulo }
  }

  return { lang: 'pt', titulo: texto.replace(/ /g, '_') }
}

async function lerJsonPublico(url) {
  const resposta = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000)
  })
  if (!resposta.ok) return null
  return resposta.json()
}

async function miniaturaWikipedia(valor) {
  const destino = analisarWikipedia(valor)
  if (!destino) return null
  const url = `https://${destino.lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(destino.titulo)}`
  const dados = await lerJsonPublico(url)
  return promoverHttps(dados?.thumbnail?.source)
}

async function miniaturaGeosearch(lat, lng) {
  const latitude = Number(lat)
  const longitude = Number(lng)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null

  const busca = `https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gscoord=${latitude}|${longitude}&gsradius=150&gslimit=1&format=json&origin=*`
  const dados = await lerJsonPublico(busca)
  const item = dados?.query?.geosearch?.[0]
  if (!item?.pageid) return null

  const info = `https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url&iiurlwidth=320&pageids=${encodeURIComponent(item.pageid)}&format=json&origin=*`
  const infoJson = await lerJsonPublico(info)
  const paginas = infoJson?.query?.pages || {}
  const pagina = paginas[item.pageid] || paginas[String(item.pageid)] || Object.values(paginas)[0]
  return promoverHttps(pagina?.imageinfo?.[0]?.thumburl)
}

async function resolverFotoDoPoi(poi) {
  const direta = urlImagemDireta(poi?.image)
  if (direta) return direta

  const commons = urlArquivoCommons(poi?.wikimedia_commons || poi?.wikimedia)
  if (commons) return commons

  if (poi?.wikipedia) {
    try {
      const thumb = await miniaturaWikipedia(poi.wikipedia)
      if (thumb) return thumb
    } catch {
      // segue para a geobusca
    }
  }

  try {
    return await miniaturaGeosearch(poi?.lat, poi?.lng)
  } catch {
    return null
  }
}

/**
 * Resolve a thumbnail for one POI. Called on hover — not while listing POIs.
 * Cached by tipo + coordinates + name. Returns null when nothing is available.
 */
export async function fotoDoPoi(poi) {
  if (!poi) return null
  const chave = chaveFoto(poi)
  if (!cacheFotos.has(chave)) {
    const pendente = resolverFotoDoPoi(poi).then(
      (url) => (typeof url === 'string' && url ? url : null),
      () => null
    )
    cacheFotos.set(chave, pendente)
  }
  return cacheFotos.get(chave)
}

export function agruparPois(pois) {
  const grupos = {}
  for (const tipo of Object.keys(TIPOS_POI)) grupos[tipo] = []
  for (const poi of pois) {
    if (!grupos[poi.tipo]) grupos[poi.tipo] = []
    grupos[poi.tipo].push(poi)
  }
  return grupos
}
