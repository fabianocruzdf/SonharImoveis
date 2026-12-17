/**
 * Clientes: lista e formulário de criar ou editar.
 */

import { api, capturar, sessaoExpirou } from './api.js'
import { aoEnviar, cabecalho, campo, criarAlerta, criarAviso, el, falhaLista, tabela } from './dom.js'
import { rotuloInteresse, textoOuVazio } from './formatos.js'

const INTERESSES = [
  { value: 'comprar', rotulo: 'Comprar' },
  { value: 'alugar', rotulo: 'Alugar' },
  { value: 'ambos', rotulo: 'Ambos' }
]

function selecionarInteresse(atual) {
  const node = el('select', { name: 'interesse', required: true })
  const conhecido = INTERESSES.some((item) => item.value === atual)
  if (!atual) {
    node.append(el('option', { value: '', text: 'Selecione', disabled: true, selected: true }))
  }
  for (const item of INTERESSES) {
    const option = el('option', { value: item.value, text: item.rotulo })
    if (item.value === atual) option.selected = true
    node.append(option)
  }
  if (atual && !conhecido) {
    node.prepend(el('option', { value: atual, text: atual, selected: true }))
  }
  node.value = atual || ''
  return node
}

function lerCliente(form) {
  const dados = new FormData(form)
  return {
    nome: textoOuVazio(dados.get('nome')),
    email: textoOuVazio(dados.get('email')),
    telefone: textoOuVazio(dados.get('telefone')),
    interesse: textoOuVazio(dados.get('interesse')),
    observacao: textoOuVazio(dados.get('observacao'))
  }
}

export function montarClientes({ onSessao }) {
  const alerta = criarAlerta()
  const ok = criarAviso('adm-ok')
  const lista = el('div', { class: 'adm-card' })
  const tituloForm = el('h2', { text: 'Novo cliente' })
  const nome = el('input', { type: 'text', name: 'nome', required: true, autocomplete: 'name' })
  const email = el('input', {
    type: 'email',
    name: 'email',
    autocomplete: 'email',
    spellcheck: 'false'
  })
  const telefone = el('input', { type: 'tel', name: 'telefone', autocomplete: 'tel' })
  const interesse = selecionarInteresse('comprar')
  const observacao = el('textarea', { name: 'observacao', rows: '4' })
  const botaoSalvar = el('button', { class: 'btn btn-gold', type: 'submit', text: 'Cadastrar cliente' })
  const botaoCancelar = el('button', {
    class: 'btn btn-ghost',
    type: 'button',
    text: 'Cancelar',
    hidden: true
  })

  let editandoId = null

  function limparFormulario() {
    editandoId = null
    tituloForm.textContent = 'Novo cliente'
    botaoSalvar.textContent = 'Cadastrar cliente'
    botaoCancelar.hidden = true
    nome.value = ''
    email.value = ''
    telefone.value = ''
    observacao.value = ''
    interesse.value = 'comprar'
  }

  function preencher(cliente) {
    editandoId = cliente.id
    tituloForm.textContent = 'Editar cliente'
    botaoSalvar.textContent = 'Salvar alterações'
    botaoCancelar.hidden = false
    nome.value = textoOuVazio(cliente.nome)
    email.value = textoOuVazio(cliente.email)
    telefone.value = textoOuVazio(cliente.telefone)
    observacao.value = textoOuVazio(cliente.observacao)
    const atual = textoOuVazio(cliente.interesse)
    if (!atual) {
      if (![...interesse.options].some((opcao) => opcao.value === '')) {
        interesse.prepend(el('option', { value: '', text: 'Não informado' }))
      }
      interesse.value = ''
    } else {
      if (![...interesse.options].some((opcao) => opcao.value === atual)) {
        interesse.prepend(el('option', { value: atual, text: atual }))
      }
      interesse.value = atual
    }
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    form.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' })
    nome.focus()
  }

  botaoCancelar.addEventListener('click', () => {
    alerta.limpar()
    limparFormulario()
  })

  const form = el('form', { class: 'adm-card adm-form' }, [
    tituloForm,
    campo('Nome', nome, { obrigatorio: true }),
    campo('E-mail', email),
    campo('Telefone', telefone),
    campo('Interesse', interesse, { obrigatorio: true }),
    campo('Observação', observacao),
    el('div', { class: 'adm-form-acoes' }, [botaoSalvar, botaoCancelar])
  ])

  async function carregar() {
    lista.replaceChildren(el('p', { class: 'adm-vazio', text: 'Carregando clientes…' }))
    try {
      const dados = await api('/api/admin/clientes')
      if (!Array.isArray(dados)) {
        throw new Error('A resposta do servidor não trouxe uma lista.')
      }
      desenhar(dados)
      return true
    } catch (erro) {
      if (sessaoExpirou(erro)) {
        onSessao()
        return false
      }
      const mensagem = erro instanceof Error ? erro.message : 'Não foi possível carregar os clientes.'
      lista.replaceChildren(falhaLista(mensagem, () => void carregar()))
      return false
    }
  }

  function desenhar(itens) {
    if (!itens.length) {
      lista.replaceChildren(el('p', { class: 'adm-vazio', text: 'Nenhum cliente cadastrado.' }))
      return
    }
    lista.replaceChildren(
      tabela(
        'Clientes cadastrados',
        ['Nome', 'E-mail', 'Telefone', 'Interesse', 'Ações'],
        itens.map((cliente) => {
          const editar = el('button', {
            type: 'button',
            class: 'btn-miudo',
            text: 'Editar',
            'aria-label': `Editar ${textoOuVazio(cliente.nome) || 'cliente'}`
          })
          const excluir = el('button', {
            type: 'button',
            class: 'btn-miudo btn-miudo-perigo',
            text: 'Excluir',
            'aria-label': `Excluir ${textoOuVazio(cliente.nome) || 'cliente'}`
          })
          editar.addEventListener('click', () => {
            alerta.limpar()
            ok.limpar()
            preencher(cliente)
          })
          excluir.addEventListener('click', () => void remover(cliente, excluir))
          return [
            textoOuVazio(cliente.nome),
            textoOuVazio(cliente.email),
            textoOuVazio(cliente.telefone),
            rotuloInteresse(cliente.interesse),
            el('div', { class: 'adm-acoes' }, [editar, excluir])
          ]
        })
      )
    )
  }

  async function remover(cliente, botao) {
    const nomeCliente = textoOuVazio(cliente.nome) || 'este cliente'
    if (!window.confirm(`Excluir o cliente "${nomeCliente}"? Esta ação não pode ser desfeita.`)) return
    alerta.limpar()
    ok.limpar()
    await aoEnviar(botao, 'Excluindo…', async () => {
      try {
        await api(`/api/admin/clientes/${encodeURIComponent(cliente.id)}`, { method: 'DELETE' })
        if (String(editandoId) === String(cliente.id)) limparFormulario()
        const carregou = await carregar()
        if (carregou) ok.mostrar('Cliente excluído.')
      } catch (erro) {
        capturar(erro, alerta, onSessao)
      }
    })
  }

  form.addEventListener('submit', (evento) => {
    evento.preventDefault()
    void aoEnviar(botaoSalvar, 'Salvando…', async () => {
      alerta.limpar()
      ok.limpar()
      const corpo = lerCliente(form)
      const eraEdicao = editandoId != null
      try {
        if (eraEdicao) {
          await api(`/api/admin/clientes/${encodeURIComponent(editandoId)}`, {
            method: 'PUT',
            json: corpo
          })
        } else {
          await api('/api/admin/clientes', { method: 'POST', json: corpo })
        }
        limparFormulario()
        const carregou = await carregar()
        if (carregou) ok.mostrar(eraEdicao ? 'Cliente atualizado.' : 'Cliente cadastrado.')
      } catch (erro) {
        capturar(erro, alerta, onSessao)
      }
    })
  })

  void carregar()

  return el('section', {}, [
    cabecalho('Painel', 'Clientes', 'Pessoas interessadas em comprar ou alugar.'),
    ok.node,
    alerta.node,
    el('div', { class: 'adm-painel' }, [form, lista])
  ])
}
