/**
 * Ajudantes de DOM do painel. Texto de usuário entra por textContent.
 */

const BOOLEANOS = new Set([
  'checked',
  'disabled',
  'hidden',
  'required',
  'multiple',
  'readOnly',
  'selected'
])

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag)
  for (const [chave, valor] of Object.entries(attrs)) {
    if (valor == null || valor === false) continue
    if (chave === 'class') node.className = String(valor)
    else if (chave === 'text') node.textContent = String(valor)
    else if (chave === 'value') node.value = String(valor)
    else if (chave.startsWith('on') && typeof valor === 'function') {
      node.addEventListener(chave.slice(2).toLowerCase(), valor)
    } else if (BOOLEANOS.has(chave)) node[chave] = true
    else node.setAttribute(chave, valor === true ? '' : String(valor))
  }
  const lista = Array.isArray(children) ? children : [children]
  for (const filho of lista.flat()) {
    if (filho == null || filho === false) continue
    node.append(filho instanceof Node ? filho : document.createTextNode(String(filho)))
  }
  return node
}

export function campo(rotulo, controle, { obrigatorio = false, ajuda, largo = false } = {}) {
  const classe = largo ? 'adm-campo adm-campo-largo' : 'adm-campo'
  const titulo = el('span', { class: 'adm-rotulo' }, [
    rotulo,
    obrigatorio ? el('span', { class: 'adm-req', text: ' *', 'aria-hidden': 'true' }) : null
  ])
  return el('label', { class: classe }, [
    titulo,
    controle,
    ajuda ? el('small', { class: 'adm-ajuda', text: ajuda }) : null
  ])
}

export function campoCheck(texto, input, { ajuda } = {}) {
  return el('label', { class: 'adm-check' }, [
    input,
    el('span', { text: texto }),
    ajuda ? el('small', { class: 'adm-ajuda', text: ajuda }) : null
  ])
}

export function criarAviso(classe) {
  const node = el('p', {
    class: classe,
    hidden: true,
    role: classe === 'adm-erro' ? 'alert' : 'status'
  })
  return {
    node,
    mostrar(texto) {
      node.hidden = false
      node.textContent = texto
    },
    limpar() {
      node.hidden = true
      node.textContent = ''
    }
  }
}

export function criarAlerta() {
  return criarAviso('adm-erro')
}

export async function aoEnviar(botao, texto, fn) {
  if (botao.disabled) return
  const form = botao.form
  const botoes = form ? [...form.querySelectorAll('button')] : [botao]
  const rotulos = new Map(botoes.map((item) => [item, item.textContent]))
  for (const item of botoes) item.disabled = true
  botao.textContent = texto
  botao.setAttribute('aria-busy', 'true')
  try {
    return await fn()
  } finally {
    if (!botao.isConnected) return
    for (const item of botoes) {
      if (item.isConnected) item.disabled = false
    }
    if (botao.textContent === texto) botao.textContent = rotulos.get(botao) ?? texto
    botao.removeAttribute('aria-busy')
  }
}

export function cabecalho(kicker, titulo, lead, extra) {
  return el('header', { class: 'adm-page-head' }, [
    el('div', {}, [
      el('p', { class: 'section-kicker', text: kicker }),
      el('h1', { text: titulo }),
      lead ? el('p', { class: 'adm-lead', text: lead }) : null
    ]),
    extra || null
  ])
}

export function tabela(rotulo, cabecalhos, linhas) {
  const table = el('table', { class: 'adm-tabela', 'aria-label': rotulo })
  const trh = el('tr')
  for (const titulo of cabecalhos) trh.append(el('th', { scope: 'col', text: titulo }))
  const tbody = el('tbody')
  for (const celulas of linhas) {
    const tr = el('tr')
    for (const celula of celulas) {
      const td = el('td')
      if (celula instanceof Node) td.append(celula)
      else td.textContent = celula == null || celula === '' ? '—' : String(celula)
      tr.append(td)
    }
    tbody.append(tr)
  }
  table.append(el('thead', {}, [trh]), tbody)
  return el('div', { class: 'adm-tabela-wrap' }, [table])
}

export function falhaLista(mensagem, tentar) {
  const botao = el('button', { type: 'button', class: 'btn btn-navy', text: 'Tentar de novo' })
  botao.addEventListener('click', tentar)
  return el('div', { class: 'adm-falha' }, [
    el('p', { class: 'adm-erro', role: 'alert', text: mensagem }),
    botao
  ])
}
