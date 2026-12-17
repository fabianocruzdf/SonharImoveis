/**
 * Tela de entrada do painel.
 */

import { api } from './api.js'
import { aoEnviar, campo, criarAlerta, el } from './dom.js'

export function montarLogin({ recado, onEntrou }) {
  const alerta = criarAlerta()
  if (recado) alerta.mostrar(recado)

  const email = el('input', {
    type: 'email',
    name: 'email',
    required: true,
    autocomplete: 'username',
    inputmode: 'email',
    spellcheck: 'false'
  })
  const senha = el('input', {
    type: 'password',
    name: 'senha',
    required: true,
    autocomplete: 'current-password'
  })
  const botao = el('button', { class: 'btn btn-gold', type: 'submit', text: 'Entrar' })

  const form = el('form', { class: 'adm-login-form' }, [
    alerta.node,
    campo('E-mail', email, { obrigatorio: true }),
    campo('Senha', senha, { obrigatorio: true }),
    botao
  ])

  form.addEventListener('submit', (evento) => {
    evento.preventDefault()
    void aoEnviar(botao, 'Entrando…', async () => {
      alerta.limpar()
      try {
        const dados = await api('/api/auth/login', {
          method: 'POST',
          json: {
            email: email.value.trim(),
            senha: senha.value
          }
        })
        const usuario = dados && (dados.cargo || dados.email) ? dados : await api('/api/auth/eu')
        onEntrou(usuario)
      } catch (erro) {
        alerta.mostrar(erro instanceof Error ? erro.message : 'Não foi possível entrar.')
        if (senha.isConnected) senha.focus()
      }
    })
  })

  const marca = el('div', { class: 'adm-login-marca' }, [
    el('img', { src: '/assets/brand/simbolo-claro.png', alt: '', width: '72', height: '36' }),
    el('p', { class: 'adm-login-nome' }, [
      el('strong', { text: 'Sonhar' }),
      el('span', { text: 'Imóveis' })
    ])
  ])

  const cartao = el('div', { class: 'adm-login-card' }, [
    el('h1', { text: 'Entrar' }),
    el('p', { class: 'adm-lead', text: 'Painel da equipe Sonhar Imóveis.' }),
    form
  ])

  queueMicrotask(() => email.focus())

  return el('div', { class: 'adm-login-pagina' }, [
    el('a', { class: 'skip-link', href: '#conteudo', text: 'Ir para o conteúdo' }),
    el('main', { class: 'adm-login', id: 'conteudo' }, [marca, cartao])
  ])
}
