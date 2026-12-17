export const BAIRROS = [
  'Lagoa Nova',
  'Nova Descoberta',
  'Candelária',
  'Capim Macio',
  'Pitimbu',
  'Neópolis',
  'Ponta Negra',
  'Nova Parnamirim',
]

const BAIRRO_SET = new Set(BAIRROS)
const FINALIDADES = new Set(['alugar', 'comprar'])
const TIPOS = new Set(['apartamento', 'casa'])
const CARGOS = new Set(['admin', 'corretor'])
const INTERESSES = new Set(['comprar', 'alugar', 'ambos'])

function texto(value) {
  return String(value ?? '').trim()
}

export function parseComodidades(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean)
  }
  if (typeof value !== 'string') return []
  const trimmed = value.trim()
  if (!trimmed) return []
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean)
      }
    } catch {
      // segue como lista separada por vírgula
    }
  }
  return trimmed.split(',').map((item) => item.trim()).filter(Boolean)
}

export function parseDestaque(value) {
  if (value === undefined || value === null || value === '') return false
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value === 1
  const v = String(value).trim().toLowerCase()
  return v === '1' || v === 'true' || v === 'on'
}

export function parseAtivo(value, fallback = true) {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const v = String(value).trim().toLowerCase()
  if (['1', 'true', 'on', 'sim'].includes(v)) return true
  if (['0', 'false', 'off', 'nao', 'não'].includes(v)) return false
  return fallback
}

function parseOpcionalNumero(value, erro, { inteiro = false, min = 0, max = Number.POSITIVE_INFINITY } = {}) {
  if (value === undefined || value === null || value === '') return { value: null }
  let raw = value
  if (typeof raw === 'string') {
    raw = raw.trim()
    if (raw.includes(',') && !raw.includes('.')) raw = raw.replace(',', '.')
  }
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || (inteiro && !Number.isInteger(n)) || n < min || n > max) {
    return { erro }
  }
  return { value: n }
}

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function validarCliente(body, { parcial = false } = {}) {
  const src = body ?? {}
  const out = {}

  if (!parcial || src.nome !== undefined) {
    const nome = texto(src.nome)
    if (!nome) return { erro: 'Informe o nome.' }
    if (nome.length > 160) return { erro: 'Nome muito longo.' }
    out.nome = nome
  }

  if (!parcial || src.email !== undefined) {
    const email = texto(src.email).toLowerCase()
    if (!email) out.email = null
    else if (!emailValido(email)) return { erro: 'E-mail inválido.' }
    else out.email = email
  }

  if (!parcial || src.telefone !== undefined) {
    const telefone = texto(src.telefone)
    if (telefone.length > 40) return { erro: 'Telefone muito longo.' }
    out.telefone = telefone || null
  }

  if (!parcial || src.interesse !== undefined) {
    const interesse = texto(src.interesse).toLowerCase()
    if (!interesse) out.interesse = null
    else if (!INTERESSES.has(interesse)) {
      return { erro: 'Interesse deve ser comprar, alugar ou ambos.' }
    } else out.interesse = interesse
  }

  if (!parcial || src.observacao !== undefined) {
    const observacao = texto(src.observacao)
    if (observacao.length > 4000) return { erro: 'Observação muito longa.' }
    out.observacao = observacao || null
  }

  return { value: out }
}

export function validarColaborador(body, { parcial = false } = {}) {
  const src = body ?? {}
  const out = {}

  if (!parcial || src.nome !== undefined) {
    const nome = texto(src.nome)
    if (!nome) return { erro: 'Informe o nome.' }
    if (nome.length > 160) return { erro: 'Nome muito longo.' }
    out.nome = nome
  }

  if (!parcial || src.email !== undefined) {
    const email = texto(src.email).toLowerCase()
    if (!email || !emailValido(email)) return { erro: 'E-mail inválido.' }
    out.email = email
  }

  if (!parcial || src.telefone !== undefined) {
    const telefone = texto(src.telefone)
    if (telefone.length > 40) return { erro: 'Telefone muito longo.' }
    out.telefone = telefone || null
  }

  if (!parcial || src.cargo !== undefined) {
    const cargo = texto(src.cargo).toLowerCase() || 'corretor'
    if (!CARGOS.has(cargo)) return { erro: 'Cargo deve ser admin ou corretor.' }
    out.cargo = cargo
  } else if (!parcial) {
    out.cargo = 'corretor'
  }

  if (!parcial || src.creci !== undefined) {
    const creci = texto(src.creci)
    if (creci.length > 40) return { erro: 'CRECI muito longo.' }
    out.creci = creci || null
  }

  if (!parcial || src.senha !== undefined) {
    if (src.senha === undefined || src.senha === null || src.senha === '') {
      if (!parcial) return { erro: 'Informe a senha.' }
    } else {
      const senha = String(src.senha)
      if (senha.length > 200) return { erro: 'Senha muito longa.' }
      out.senha = senha
    }
  } else if (!parcial) {
    return { erro: 'Informe a senha.' }
  }

  if (!parcial || src.ativo !== undefined) {
    out.ativo = parseAtivo(src.ativo, true)
  }

  return { value: out }
}

export function validarImovel(body) {
  const src = body ?? {}
  const titulo = texto(src.titulo)
  if (!titulo) return { erro: 'Informe o título.' }
  if (titulo.length > 200) return { erro: 'Título muito longo.' }

  const finalidade = texto(src.finalidade).toLowerCase()
  if (!FINALIDADES.has(finalidade)) return { erro: 'Finalidade deve ser alugar ou comprar.' }

  const tipo = texto(src.tipo).toLowerCase()
  if (!TIPOS.has(tipo)) return { erro: 'Tipo deve ser apartamento ou casa.' }

  const bairro = texto(src.bairro)
  if (!BAIRRO_SET.has(bairro)) {
    return { erro: 'Escolha um bairro da Zona Sul de Natal ou Nova Parnamirim.' }
  }

  const cidade = texto(src.cidade) || 'Natal'
  if (cidade.length > 80) return { erro: 'Cidade muito longa.' }

  const endereco = texto(src.endereco)
  if (endereco.length > 200) return { erro: 'Endereço muito longo.' }

  const descricao = texto(src.descricao)
  if (descricao.length > 5000) return { erro: 'Descrição muito longa.' }

  const preco = parseOpcionalNumero(src.preco, 'Preço inválido.')
  if (preco.erro) return preco
  const condominio = parseOpcionalNumero(src.condominio, 'Condomínio inválido.')
  if (condominio.erro) return condominio
  const area = parseOpcionalNumero(src.area, 'Área inválida.')
  if (area.erro) return area
  const quartos = parseOpcionalNumero(src.quartos, 'Quartos inválidos.', { inteiro: true })
  if (quartos.erro) return quartos
  const banheiros = parseOpcionalNumero(src.banheiros, 'Banheiros inválidos.', { inteiro: true })
  if (banheiros.erro) return banheiros
  const vagas = parseOpcionalNumero(src.vagas, 'Vagas inválidas.', { inteiro: true })
  if (vagas.erro) return vagas

  const lat = parseOpcionalNumero(src.lat, 'Latitude inválida.', { min: -90, max: 90 })
  if (lat.erro) return lat
  const lng = parseOpcionalNumero(src.lng, 'Longitude inválida.', { min: -180, max: 180 })
  if (lng.erro) return lng

  const comodidades = parseComodidades(src.comodidades)
  if (comodidades.length > 40) return { erro: 'Há comodidades demais.' }
  if (comodidades.some((item) => item.length > 80)) return { erro: 'Comodidade muito longa.' }

  let fotos
  if (src.fotos !== undefined && src.fotos !== null) {
    if (!Array.isArray(src.fotos) || src.fotos.some((item) => typeof item !== 'string')) {
      return { erro: 'Fotos devem ser uma lista de endereços.' }
    }
    if (src.fotos.length > 30) return { erro: 'Há fotos demais.' }
    fotos = src.fotos
  }

  return {
    value: {
      titulo,
      finalidade,
      tipo,
      bairro,
      cidade,
      endereco: endereco || null,
      lat: lat.value,
      lng: lng.value,
      preco: preco.value,
      condominio: condominio.value ?? 0,
      area: area.value,
      quartos: quartos.value,
      banheiros: banheiros.value,
      vagas: vagas.value,
      descricao: descricao || null,
      comodidades,
      destaque: parseDestaque(src.destaque),
      fotos,
    },
  }
}

const CAMPOS_RASCUNHO = [
  'finalidade',
  'tipo',
  'bairro',
  'cidade',
  'endereco',
  'preco',
  'condominio',
  'area',
  'quartos',
  'banheiros',
  'vagas',
]

export function camposRascunho(body) {
  const src = body ?? {}
  const out = {}
  for (const campo of CAMPOS_RASCUNHO) {
    const valor = src[campo]
    out[campo] = valor == null ? '' : String(valor).trim()
  }
  out.cidade = out.cidade || 'Natal'
  out.comodidades = parseComodidades(src.comodidades)
  out.destaque = parseDestaque(src.destaque)
  return out
}
