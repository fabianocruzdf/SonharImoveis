/**
 * Colaboradores (somente cargo admin). A senha gravada nunca é exibida.
 */

import { api, capturar, sessaoExpirou } from './api.js'
import { aoEnviar, cabecalho, campo, campoCheck, criarAlerta, criarAviso, el, falhaLista, tabela } from './dom.js'
import { comoBooleano, rotuloCargo, textoOuVazio } from './formatos.js'

function selecionarCargo(atual) {
  const node = el('select', { name: 'cargo', required: true })
  for (const item of [
    { value: 'corretor', rotulo: 'Corretor' },
    { value: 'admin', rotulo: 'Administrador' }
  ]) {
    const option = el('option', { value: item.value, text: item.rotulo })
    if (item.value === atual) option.selected = true
    node.append(option)
  }
  node.value = atual || 'corretor'
  return node
}

export function montarColaboradores({ onSessao }) {
  const alerta = criarAlerta()
  const ok = criarAviso('adm-ok')
  const lista = el('div', { class: 'adm-card' })
  const tituloForm = el('h2', { text: 'Novo colaborador' })
  const ajudaSenha = el('small', {
    class: 'adm-ajuda',
    hidden: true,
    text: 'Deixe em branco para manter a senha atual.'
  })

  const nome = el('input', { type: 'text', name: 'nome', required: true, autocomplete: 'name' })
  const email = el('input', {
    type: 'email',
    name: 'email',
    required: true,
    autocomplete: 'off',
    spellcheck: 'false'
  })
  const telefone = el('input', { type: 'tel', name: 'telefone', autocomplete: 'tel' })
  const creci = el('input', { type: 'text', name: 'creci', autocomplete: 'off' })
  const cargo = selecionarCargo('corretor')
  const senha = el('input', {
    type: 'password',
    name: 'senha',
    required: true,
    autocomplete: 'new-password'
  })
  const ativo = el('input', { type: 'checkbox', name: 'ativo', value: 'true', checked: true })
  const botaoSalvar = el('button', { class: 'btn btn-gold', type: 'submit', text: 'Cadastrar colaborador' })
  const botaoCancelar = el('button', {
    class: 'btn btn-ghost',
    type: 'button',
    text: 'Cancelar',
    hidden: true
  })

  let editandoId = null

  function marcarSenha(obrigatoria) {
    senha.required = obrigatoria
    ajudaSenha.hidden = obrigatoria
    const marca = senha.closest('label')?.querySelector('.adm-req')
    if (marca) marca.hidden = !obrigatoria
  }

  function modoCriar() {
    editandoId = null
    tituloForm.textContent = 'Novo colaborador'
    botaoSalvar.textContent = 'Cadastrar colaborador'
    botaoCancelar.hidden = true
    marcarSenha(true)
    nome.value = ''
    email.value = ''
    telefone.value = ''
    creci.value = ''
    senha.value = ''
    cargo.value = 'corretor'
    ativo.checked = true
  }

  function preencher(pessoa) {
    editandoId = pessoa.id
    tituloForm.textContent = 'Editar colaborador'
    botaoSalvar.textContent = 'Salvar alterações'
    botaoCancelar.hidden = false
    marcarSenha(false)
    senha.value = ''
    nome.value = textoOuVazio(pessoa.nome)
    email.value = textoOuVazio(pessoa.email)
    telefone.value = textoOuVazio(pessoa.telefone)
    creci.value = textoOuVazio(pessoa.creci)
    const cargoAtual = textoOuVazio(pessoa.cargo) || 'corretor'
    if (![...cargo.options].some((opcao) => opcao.value === cargoAtual)) {
      cargo.prepend(el('option', { value: cargoAtual, text: cargoAtual }))
    }
    cargo.value = cargoAtual
    ativo.checked = comoBooleano(pessoa.ativo)
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    form.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' })
    nome.focus()
  }

  botaoCancelar.addEventListener('click', () => {
    alerta.limpar()
    modoCriar()
  })

  const form = el('form', { class: 'adm-card adm-form', autocomplete: 'off' }, [
    tituloForm,
    campo('Nome', nome, { obrigatorio: true }),
    campo('E-mail', email, { obrigatorio: true }),
    campo('Telefone', telefone),
    campo('CRECI', creci),
    campo('Cargo', cargo, { obrigatorio: true }),
    campo('Senha', el('span', { class: 'adm-senha' }, [senha, ajudaSenha]), {
      obrigatorio: true
    }),
    campoCheck('Ativo', ativo),
    el('div', { class: 'adm-form-acoes' }, [botaoSalvar, botaoCancelar])
  ])

  function corpoDoFormulario() {
    const dados = new FormData(form)
    const corpo = {
      nome: textoOuVazio(dados.get('nome')),
      email: textoOuVazio(dados.get('email')),
      telefone: textoOuVazio(dados.get('telefone')),
      creci: textoOuVazio(dados.get('creci')),
      cargo: textoOuVazio(dados.get('cargo')),
      ativo: ativo.checked
    }
    const novaSenha = senha.value.trim()
    if (novaSenha) corpo.senha = novaSenha
    return corpo
  }

  async function carregar() {
    lista.replaceChildren(el('p', { class: 'adm-vazio', text: 'Carregando colaboradores…' }))
    try {
      const dados = await api('/api/admin/colaboradores')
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
      const mensagem = erro instanceof Error ? erro.message : 'Não foi possível carregar os colaboradores.'
      lista.replaceChildren(falhaLista(mensagem, () => void carregar()))
      return false
    }
  }

  function desenhar(itens) {
    if (!itens.length) {
      lista.replaceChildren(el('p', { class: 'adm-vazio', text: 'Nenhum colaborador cadastrado.' }))
      return
    }
    lista.replaceChildren(
      tabela(
        'Colaboradores',
        ['Nome', 'E-mail', 'Cargo', 'Ativo', 'Ações'],
        itens.map((pessoa) => {
          const rotulo = textoOuVazio(pessoa.nome) || 'colaborador'
          const editar = el('button', {
            type: 'button',
            class: 'btn-miudo',
            text: 'Editar',
            'aria-label': `Editar ${rotulo}`
          })
          const excluir = el('button', {
            type: 'button',
            class: 'btn-miudo btn-miudo-perigo',
            text: 'Excluir',
            'aria-label': `Excluir ${rotulo}`
          })
          editar.addEventListener('click', () => {
            alerta.limpar()
            ok.limpar()
            preencher(pessoa)
          })
          excluir.addEventListener('click', () => void remover(pessoa, excluir))
          const selo = el('span', {
            class: comoBooleano(pessoa.ativo) ? 'adm-pill' : 'adm-pill adm-pill-off',
            text: comoBooleano(pessoa.ativo) ? 'Ativo' : 'Inativo'
          })
          return [
            textoOuVazio(pessoa.nome),
            textoOuVazio(pessoa.email),
            rotuloCargo(pessoa.cargo),
            selo,
            el('div', { class: 'adm-acoes' }, [editar, excluir])
          ]
        })
      )
    )
  }

  async function remover(pessoa, botao) {
    const rotulo = textoOuVazio(pessoa.nome) || 'este colaborador'
    if (!window.confirm(`Excluir o colaborador "${rotulo}"? Esta ação não pode ser desfeita.`)) return
    alerta.limpar()
    ok.limpar()
    await aoEnviar(botao, 'Excluindo…', async () => {
      try {
        await api(`/api/admin/colaboradores/${encodeURIComponent(pessoa.id)}`, { method: 'DELETE' })
        if (String(editandoId) === String(pessoa.id)) modoCriar()
        const carregou = await carregar()
        if (carregou) ok.mostrar('Colaborador excluído.')
      } catch (erro) {
        capturar(erro, alerta, onSessao)
      }
    })
  }

  form.addEventListener('submit', (evento) => {
    evento.preventDefault()
    if (editandoId == null && !senha.value.trim()) {
      alerta.mostrar('Informe uma senha para o novo colaborador.')
      senha.focus()
      return
    }
    void aoEnviar(botaoSalvar, 'Salvando…', async () => {
      alerta.limpar()
      ok.limpar()
      const eraEdicao = editandoId != null
      const corpo = corpoDoFormulario()
      if (!eraEdicao && !corpo.senha) {
        alerta.mostrar('Informe uma senha para o novo colaborador.')
        return
      }
      try {
        if (eraEdicao) {
          await api(`/api/admin/colaboradores/${encodeURIComponent(editandoId)}`, {
            method: 'PUT',
            json: corpo
          })
        } else {
          await api('/api/admin/colaboradores', { method: 'POST', json: corpo })
        }
        modoCriar()
        const carregou = await carregar()
        if (carregou) ok.mostrar(eraEdicao ? 'Colaborador atualizado.' : 'Colaborador cadastrado.')
      } catch (erro) {
        capturar(erro, alerta, onSessao)
      }
    })
  })

  void carregar()

  return el('section', {}, [
    cabecalho('Painel', 'Colaboradores', 'Quem acessa este painel.'),
    ok.node,
    alerta.node,
    el('div', { class: 'adm-painel' }, [form, lista])
  ])
}
