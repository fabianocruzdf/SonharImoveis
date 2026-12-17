/**
 * Painel /adm: sessão, navegação e telas.
 */

import { api, ErroApi, sessaoExpirou } from './api.js'
import { aoEnviar, el } from './dom.js'
import { rotuloCargo } from './formatos.js'
import { montarLogin } from './login.js'
import { montarClientes } from './clientes.js'
import { montarColaboradores } from './colaboradores.js'
import { montarAssistente, montarEdicao, montarListaImoveis } from './imoveis.js'

const app = document.querySelector('#app')

const estado = {
  usuario: null,
  tela: 'imoveis',
  imovel: null,
  recado: '',
  recadoLogin: ''
}

let shellMontado = false
let ticketSessao = 0

const TITULOS = {
  imoveis: 'Imóveis',
  novo: 'Novo imóvel',
  editar: 'Editar imóvel',
  clientes: 'Clientes',
  colaboradores: 'Colaboradores'
}

function usuarioValido(dados) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return null
  if (dados.cargo || dados.email || dados.nome) return dados
  return null
}

function ehAdmin() {
  return estado.usuario?.cargo === 'admin'
}

function onSessao() {
  estado.usuario = null
  estado.imovel = null
  estado.recado = ''
  estado.recadoLogin = 'Sua sessão expirou. Entre novamente.'
  shellMontado = false
  pintar()
}

function abrirLista(mensagem = '') {
  estado.tela = 'imoveis'
  estado.imovel = null
  estado.recado = mensagem
  pintar()
}

function ir(tela) {
  if (tela === 'colaboradores' && !ehAdmin()) {
    abrirLista()
    return
  }
  estado.tela = tela
  estado.imovel = null
  estado.recado = ''
  pintar()
}

function entrou(usuario) {
  const valido = usuarioValido(usuario)
  if (!valido) {
    estado.usuario = null
    estado.recadoLogin = 'Não foi possível ler a sessão.'
    shellMontado = false
    pintar()
    return
  }
  estado.usuario = valido
  estado.tela = 'imoveis'
  estado.imovel = null
  estado.recado = ''
  shellMontado = false
  pintar()
}

function montarFalha(mensagem) {
  const botao = el('button', { type: 'button', class: 'btn btn-gold', text: 'Tentar de novo' })
  botao.addEventListener('click', () => void verificarSessao())
  return el('div', { class: 'adm-login-pagina' }, [
    el('main', { class: 'adm-login', id: 'conteudo' }, [
      el('div', { class: 'adm-login-card' }, [
        el('h1', { text: 'Painel indisponível' }),
        el('p', { class: 'adm-erro', role: 'alert', text: mensagem }),
        botao
      ])
    ])
  ])
}

function montarShell() {
  const usuario = estado.usuario
  const marca = el(
    'button',
    { type: 'button', class: 'adm-brand', 'aria-label': 'Sonhar Imóveis — painel' },
    [
      el('img', { src: '/assets/brand/simbolo-claro.png', alt: '', width: '64', height: '32' }),
      el('span', { class: 'adm-brand-text' }, [
        el('strong', { text: 'Sonhar' }),
        el('span', { text: 'Imóveis' })
      ])
    ]
  )
  marca.addEventListener('click', () => abrirLista())

  const nav = el('nav', { class: 'adm-nav', 'aria-label': 'Seções do painel' })
  const secoes = [
    ['imoveis', 'Imóveis'],
    ['clientes', 'Clientes']
  ]
  if (ehAdmin()) secoes.push(['colaboradores', 'Colaboradores'])
  for (const [tela, rotulo] of secoes) {
    const botao = el('button', { type: 'button', text: rotulo, 'data-tela': tela })
    botao.addEventListener('click', () => ir(tela))
    nav.append(botao)
  }

  const sair = el('button', { type: 'button', class: 'adm-sair', text: 'Sair' })
  const erroSaida = el('p', { class: 'adm-erro adm-header-erro', hidden: true, role: 'alert' })
  sair.addEventListener('click', () => {
    void aoEnviar(sair, 'Saindo…', async () => {
      erroSaida.hidden = true
      erroSaida.textContent = ''
      try {
        await api('/api/auth/logout', { method: 'POST' })
      } catch (erro) {
        if (!sessaoExpirou(erro)) {
          erroSaida.hidden = false
          erroSaida.textContent = erro instanceof Error ? erro.message : 'Não foi possível sair.'
          return
        }
      }
      estado.usuario = null
      estado.tela = 'imoveis'
      estado.imovel = null
      estado.recado = ''
      shellMontado = false
      pintar()
    })
  })

  const header = el('header', { class: 'adm-header' }, [
    el('div', { class: 'wrap adm-header-inner' }, [
      marca,
      nav,
      el('div', { class: 'adm-conta' }, [
        el('p', { class: 'adm-quem' }, [
          el('strong', { text: usuario.nome || usuario.email || 'Equipe' }),
          el('span', { text: rotuloCargo(usuario.cargo) })
        ]),
        sair
      ]),
      erroSaida
    ])
  ])

  return el('div', { class: 'adm-shell' }, [
    el('a', { class: 'skip-link', href: '#conteudo', text: 'Ir para o conteúdo' }),
    header,
    el('main', { class: 'adm-main wrap', id: 'conteudo' })
  ])
}

function atualizarNav() {
  const ativa = estado.tela === 'novo' || estado.tela === 'editar' ? 'imoveis' : estado.tela
  for (const botao of app.querySelectorAll('.adm-nav button')) {
    if (botao.dataset.tela === ativa) botao.setAttribute('aria-current', 'page')
    else botao.removeAttribute('aria-current')
  }
}

function montarTela() {
  if (estado.tela === 'colaboradores' && !ehAdmin()) estado.tela = 'imoveis'

  if (estado.tela === 'clientes') return montarClientes({ onSessao })
  if (estado.tela === 'colaboradores') return montarColaboradores({ onSessao })
  if (estado.tela === 'novo') {
    return montarAssistente({
      onVoltar: () => abrirLista(),
      onPublicado: (mensagem) => abrirLista(mensagem),
      onSessao
    })
  }
  if (estado.tela === 'editar' && estado.imovel) {
    return montarEdicao({
      imovel: estado.imovel,
      onVoltar: () => abrirLista(),
      onSalvo: (mensagem) => abrirLista(mensagem),
      onSessao
    })
  }

  const recado = estado.recado
  estado.recado = ''
  return montarListaImoveis({
    recado,
    onNovo: () => ir('novo'),
    onEditar: (imovel) => {
      estado.imovel = imovel
      estado.tela = 'editar'
      estado.recado = ''
      pintar()
    },
    onSessao
  })
}

function pintar() {
  if (!app) return
  if (!estado.usuario) {
    shellMontado = false
    document.title = 'Entrar | Sonhar Imóveis'
    const recado = estado.recadoLogin
    estado.recadoLogin = ''
    app.replaceChildren(montarLogin({ recado, onEntrou: entrou }))
    return
  }

  if (estado.tela === 'colaboradores' && !ehAdmin()) estado.tela = 'imoveis'
  if (estado.tela === 'editar' && !estado.imovel) estado.tela = 'imoveis'
  document.title = `${TITULOS[estado.tela] || 'Administração'} | Sonhar Imóveis`
  if (!shellMontado) {
    app.replaceChildren(montarShell())
    shellMontado = true
  }
  atualizarNav()
  const conteudo = app.querySelector('#adm-conteudo') || app.querySelector('#conteudo')
  conteudo.replaceChildren(montarTela())
  const titulo = conteudo.querySelector('h1')
  if (titulo) {
    titulo.tabIndex = -1
    titulo.focus({ preventScroll: true })
  }
  window.scrollTo(0, 0)
}

async function verificarSessao() {
  const ticket = ++ticketSessao
  shellMontado = false
  estado.usuario = null
  document.title = 'Administração | Sonhar Imóveis'
  app.replaceChildren(el('p', { class: 'adm-esperando', text: 'Verificando sessão…' }))
  try {
    const dados = await api('/api/auth/eu')
    if (ticket !== ticketSessao) return
    const usuario = usuarioValido(dados)
    if (!usuario) throw new ErroApi('Não foi possível ler a sessão.', 200)
    estado.usuario = usuario
    estado.tela = 'imoveis'
    estado.imovel = null
    pintar()
  } catch (erro) {
    if (ticket !== ticketSessao) return
    estado.usuario = null
    shellMontado = false
    if (sessaoExpirou(erro)) {
      pintar()
      return
    }
    document.title = 'Painel indisponível | Sonhar Imóveis'
    app.replaceChildren(
      montarFalha(erro instanceof Error ? erro.message : 'Não foi possível verificar a sessão.')
    )
  }
}

verificarSessao()
