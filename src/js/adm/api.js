/**
 * Chamadas do painel. O cookie da sessão vai junto e o campo `erro` do JSON
 * aparece na interface.
 */

export class ErroApi extends Error {
  constructor(mensagem, status) {
    super(mensagem)
    this.name = 'ErroApi'
    this.status = status
  }
}

function mensagemErro(dados, status, caminho) {
  if (dados && typeof dados.erro === 'string' && dados.erro.trim()) return dados.erro.trim()
  if (status === 401 && String(caminho).includes('/api/auth/login')) {
    return 'E-mail ou senha não conferem.'
  }
  if (status === 401) return 'Sessão expirada. Entre novamente.'
  if (status === 403) return 'Você não tem permissão para esta ação.'
  if (status === 413) return 'As fotos passaram do limite (até 12 arquivos, 8 MB cada).'
  return 'Não foi possível concluir a ação. Tente de novo.'
}

export function sessaoExpirou(erro) {
  return erro instanceof ErroApi && erro.status === 401
}

export async function api(caminho, opcoes = {}) {
  const { method = 'GET', json, body, headers } = opcoes
  const init = {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json', ...headers }
  }

  if (json !== undefined) {
    init.headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(json)
  } else if (body !== undefined) {
    init.body = body
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      delete init.headers['Content-Type']
      delete init.headers['content-type']
    }
  }

  let resposta
  try {
    resposta = await fetch(caminho, init)
  } catch {
    throw new ErroApi('Sem conexão com o servidor. Verifique a rede e tente de novo.', 0)
  }

  const texto = await resposta.text()
  let dados = null
  if (texto) {
    try {
      dados = JSON.parse(texto)
    } catch {
      dados = null
    }
  }

  if (!resposta.ok) throw new ErroApi(mensagemErro(dados, resposta.status, caminho), resposta.status)
  return dados
}

export function capturar(erro, alerta, onSessao) {
  if (sessaoExpirou(erro)) {
    onSessao()
    return
  }
  const texto = erro instanceof Error ? erro.message : 'Não foi possível concluir a ação. Tente de novo.'
  alerta.mostrar(texto)
}
