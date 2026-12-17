/**
 * Rótulos e coerção dos dados do painel. A senha nunca entra aqui.
 */

export function numeroOuNulo(valor) {
  if (valor == null) return null
  const texto = String(valor).trim().replace(',', '.')
  if (!texto) return null
  const n = Number(texto)
  return Number.isFinite(n) ? n : null
}

export function numeroInteiro(valor) {
  const n = numeroOuNulo(valor)
  return n == null ? null : Math.trunc(n)
}

export function comoBooleano(valor) {
  return valor === true || valor === 1 || valor === '1' || valor === 'true' || valor === 'on'
}

export function textoOuVazio(valor) {
  return String(valor ?? '').trim()
}

function listaDeTexto(valor) {
  if (Array.isArray(valor)) return valor
  if (typeof valor !== 'string') return []
  const texto = valor.trim()
  if (!texto) return []
  if (texto.startsWith('[')) {
    try {
      const parsed = JSON.parse(texto)
      if (Array.isArray(parsed)) return parsed
    } catch {
      // segue como texto separado por vírgula
    }
  }
  return texto.split(',')
}

export function listaComodidades(valor) {
  return listaDeTexto(valor)
    .map((item) => String(item ?? '').trim())
    .filter(Boolean)
}

export function urlFoto(src) {
  const texto = String(src || '').trim()
  if (texto.startsWith('/') && !texto.startsWith('//')) return texto
  if (/^https?:\/\//i.test(texto)) return texto
  return ''
}

export function listaFotos(valor) {
  return listaDeTexto(valor)
    .map((foto) => {
      if (typeof foto === 'string') return foto.trim()
      if (foto && typeof foto === 'object') {
        if (typeof foto.url === 'string') return foto.url.trim()
        if (typeof foto.src === 'string') return foto.src.trim()
      }
      return ''
    })
    .filter(Boolean)
}

export function moeda(valor) {
  const n = Number(valor)
  if (!Number.isFinite(n)) return 'Sob consulta'
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function formatarPreco(imovel) {
  const valor = moeda(imovel?.preco)
  if (valor === 'Sob consulta') return valor
  return imovel?.finalidade === 'alugar' ? `${valor}/mês` : valor
}

export function rotuloFinalidade(valor) {
  if (valor === 'alugar') return 'Alugar'
  if (valor === 'comprar') return 'Comprar'
  return valor || '—'
}

export function rotuloTipo(valor) {
  if (valor === 'apartamento') return 'Apartamento'
  if (valor === 'casa') return 'Casa'
  return valor || '—'
}

export function rotuloInteresse(valor) {
  if (valor === 'comprar') return 'Comprar'
  if (valor === 'alugar') return 'Alugar'
  if (valor === 'ambos') return 'Ambos'
  return valor || '—'
}

export function rotuloCargo(valor) {
  if (valor === 'admin') return 'Administrador'
  if (valor === 'corretor') return 'Corretor'
  return valor || '—'
}

export function valorNumero(valor) {
  const n = numeroOuNulo(valor)
  return n == null ? '' : String(n)
}
