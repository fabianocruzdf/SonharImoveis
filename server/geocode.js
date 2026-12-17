const USER_AGENT = 'SonharImoveis/1.0 (contato@sonharimoveis.site)'

export async function geocode({ endereco, bairro, cidade }) {
  const q = [endereco, bairro, cidade, 'RN', 'Brazil']
    .map((parte) => (parte == null ? '' : String(parte).trim()))
    .filter(Boolean)
    .join(', ')
  if (!q) return null

  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('limit', '1')
  url.searchParams.set('q', q)

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    const data = await res.json()
    const hit = Array.isArray(data) ? data[0] : null
    if (!hit) return null
    const lat = Number(hit.lat)
    const lng = Number(hit.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
    return { lat, lng }
  } catch (err) {
    console.error('Geocodificação indisponível:', err.message)
    return null
  }
}
