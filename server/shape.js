export function parseJsonArray(value) {
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === 'string')
  }
  if (typeof value !== 'string' || !value.trim()) return []
  try {
    const parsed = JSON.parse(value)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item) => typeof item === 'string')
  } catch {
    return []
  }
}

function asNumber(value) {
  if (value == null) return null
  const n = typeof value === 'bigint' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

export function toPublicImovel(row) {
  if (!row) return null
  return {
    id: asNumber(row.id),
    titulo: row.titulo,
    finalidade: row.finalidade,
    tipo: row.tipo,
    bairro: row.bairro,
    cidade: row.cidade || 'Natal',
    endereco: row.endereco ?? '',
    lat: asNumber(row.lat),
    lng: asNumber(row.lng),
    preco: asNumber(row.preco),
    condominio: asNumber(row.condominio) ?? 0,
    area: asNumber(row.area),
    quartos: asNumber(row.quartos),
    banheiros: asNumber(row.banheiros),
    vagas: asNumber(row.vagas),
    descricao: row.descricao ?? '',
    comodidades: parseJsonArray(row.comodidades),
    destaque: row.destaque === 1 || row.destaque === true,
    fotos: parseJsonArray(row.fotos),
  }
}

export function toPublicColaborador(row) {
  return {
    id: asNumber(row.id),
    nome: row.nome,
    email: row.email,
    telefone: row.telefone ?? null,
    cargo: row.cargo,
    creci: row.creci ?? null,
    ativo: row.ativo === 1 || row.ativo === true,
    criado_em: row.criado_em,
  }
}

export function toPublicCliente(row) {
  return {
    id: asNumber(row.id),
    nome: row.nome,
    email: row.email ?? null,
    telefone: row.telefone ?? null,
    interesse: row.interesse ?? null,
    observacao: row.observacao ?? null,
    criado_em: row.criado_em,
  }
}

export function toAuthUser(row) {
  return {
    id: asNumber(row.id),
    nome: row.nome,
    email: row.email,
    cargo: row.cargo,
  }
}
