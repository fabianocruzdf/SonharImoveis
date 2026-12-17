/**
 * Carteira pública: a API vem primeiro. O JSON estático só entra se a
 * requisição falhar ou se o corpo não for uma lista.
 */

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

export async function carregarImoveis() {
  try {
    const resposta = await fetch('/api/imoveis', {
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    })
    if (resposta.ok) {
      const dados = await resposta.json()
      if (Array.isArray(dados)) return dados
    }
  } catch {
    // API indisponível ou corpo inválido: usa o arquivo estático
  }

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
