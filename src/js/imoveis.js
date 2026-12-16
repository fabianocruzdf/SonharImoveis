/**
 * Entry for imoveis.html: load portfolio, map, filters and property card.
 */

import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import '../css/imoveis.css'

import { criarMapa } from './mapa.js'
import { aplicarParametrosDaUrl, criarPainelFiltros, filtrarImoveis } from './filtros.js'
import { criarCardImovel } from './card.js'
import {
  RAIO_CARD_M,
  RAIO_FILTRO_M,
  buscarPoisDaArea,
  buscarPoisProximos,
  imovelTemPois
} from './pois.js'

const avisoDados = document.querySelector('#aviso-dados')
const mapaEl = document.querySelector('#mapa')
const painel = document.querySelector('#painel-filtros')
const botaoReabrir = document.querySelector('#btn-reabrir-filtros')
const cardEl = document.querySelector('#card-imovel')

let todosImoveis = []
let imoveisVisiveis = []
let buscaEmAndamento = 0
let poisDoImovelAberto = null
let linkInicialAplicado = false

function urlTrouxeFiltros(search = window.location.search) {
  const params = new URLSearchParams(search)
  return ['finalidade', 'tipo', 'bairro'].some((chave) =>
    params.getAll(chave).some((valor) => String(valor).split(',').some((parte) => parte.trim() !== ''))
  )
}

function mostrarAviso(texto) {
  if (!avisoDados) return
  if (!texto) {
    avisoDados.hidden = true
    avisoDados.textContent = ''
    return
  }
  avisoDados.hidden = false
  avisoDados.textContent = texto
}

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

async function carregarImoveis() {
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

async function iniciar() {
  if (!mapaEl) return

  let mapaApi
  try {
    mapaApi = criarMapa(L, mapaEl)
    requestAnimationFrame(() => {
      mapaApi.invalidar()
      mapaApi.enquadrarArea()
    })
  } catch (erro) {
    mostrarAviso('Não foi possível iniciar o mapa. Verifique se o pacote leaflet está instalado.')
    console.error(erro)
    return
  }

  const filtrosApi = criarPainelFiltros({
    painel,
    botaoReabrir,
    onBuscar: (filtros) => aplicarBusca(filtros)
  })

  const cardApi = criarCardImovel({
    card: cardEl,
    onAbrir: () => {
      filtrosApi.colapsar()
      mapaApi.invalidar()
    },
    onFechar: () => {
      poisDoImovelAberto = null
      mapaApi.limparContexto()
      mapaApi.limparSelecao()
      filtrosApi.expandir()
      mapaApi.invalidar()
      if (imoveisVisiveis.length === todosImoveis.length) mapaApi.enquadrarArea()
      else mapaApi.enquadrarImoveis(imoveisVisiveis)
    },
    onExpandir: () => mapaApi.invalidar(),
    onRestaurar: () => mapaApi.invalidar()
  })

  async function abrirImovel(imovel) {
    mapaApi.selecionar(imovel.id)
    cardApi.abrir(imovel)
    poisDoImovelAberto = null
    try {
      const resultado = await buscarPoisProximos(imovel.lat, imovel.lng, { raio: RAIO_CARD_M })
      if (cardApi.imovelAtual()?.id !== imovel.id) return
      const pois = resultado?.pois || []
      poisDoImovelAberto = pois
      cardApi.definirPois(resultado)
      mapaApi.mostrarContexto(imovel, pois)
    } catch {
      if (cardApi.imovelAtual()?.id !== imovel.id) return
      cardApi.definirPoisErro()
      mapaApi.mostrarContexto(imovel, [])
    }
  }

  async function abrirImovelPorId(imovelId) {
    if (imovelId == null || imovelId === '') return
    const id = Number(imovelId)
    if (!Number.isFinite(id)) return
    const imovel = todosImoveis.find((item) => Number(item.id) === id)
    if (!imovel) return
    mostrarAviso('')
    await abrirImovel(imovel)
  }

  mapaApi.aoSelecionar((imovel) => {
    void abrirImovel(imovel)
  })

  async function aplicarBusca(filtros) {
    const ticket = ++buscaEmAndamento
    filtrosApi.setStatus('Buscando…')

    let resultado = filtrarImoveis(todosImoveis, filtros)

    if (filtros.pontos.length) {
      const { pois, fonte } = await buscarPoisDaArea(filtros.pontos)
      if (ticket !== buscaEmAndamento) return
      resultado = resultado.filter((imovel) =>
        imovelTemPois(imovel, pois, filtros.pontos, RAIO_FILTRO_M)
      )
      const origem = fonte === 'fallback' ? 'pontos da base local' : 'pontos do OpenStreetMap'
      filtrosApi.setStatus(
        `${resultado.length} ${resultado.length === 1 ? 'imóvel encontrado' : 'imóveis encontrados'} · ${origem}`
      )
    } else {
      filtrosApi.setStatus(
        `${resultado.length} ${resultado.length === 1 ? 'imóvel encontrado' : 'imóveis encontrados'}`
      )
    }

    if (ticket !== buscaEmAndamento) return

    const cardAberto = cardApi.estaAberto()
    if (cardAberto) mapaApi.limparContexto()

    imoveisVisiveis = resultado
    mapaApi.definirMarcadores(imoveisVisiveis)

    let enquadrou = false
    if (cardAberto) {
      const atual = cardApi.imovelAtual()
      const segueAberto = atual && imoveisVisiveis.some((item) => item.id === atual.id)
      if (!segueAberto) {
        cardApi.fechar()
        enquadrou = true
      } else if (poisDoImovelAberto && atual) {
        mapaApi.mostrarContexto(atual, poisDoImovelAberto)
        enquadrou = true
      }
    }
    if (!enquadrou) mapaApi.enquadrarImoveis(imoveisVisiveis)

    if (!todosImoveis.length) {
      mostrarAviso('Os imóveis ainda não foram carregados. A página atualiza quando src/data/imoveis.json estiver disponível.')
    } else if (!imoveisVisiveis.length) {
      mostrarAviso('Nenhum imóvel corresponde a estes filtros.')
    } else {
      mostrarAviso('')
    }
  }

  function publicarStatusInicial() {
    if (!todosImoveis.length) {
      mostrarAviso('Os imóveis ainda não foram carregados. A página atualiza quando src/data/imoveis.json estiver disponível.')
      filtrosApi.setStatus('Aguardando dados dos imóveis')
      return
    }
    mostrarAviso('')
    filtrosApi.setStatus(
      `${todosImoveis.length} ${todosImoveis.length === 1 ? 'imóvel no mapa' : 'imóveis no mapa'}`
    )
  }

  async function montarImoveis(lista) {
    todosImoveis = lista
    imoveisVisiveis = lista
    mapaApi.definirMarcadores(imoveisVisiveis)
    mapaApi.invalidar()

    if (!linkInicialAplicado) {
      const { imovelId } = aplicarParametrosDaUrl(filtrosApi.form) || {}
      const comFiltros = urlTrouxeFiltros()
      if (!todosImoveis.length) {
        if (comFiltros) await aplicarBusca(filtrosApi.ler())
        else publicarStatusInicial()
        return
      }
      linkInicialAplicado = true
      if (comFiltros) await aplicarBusca(filtrosApi.ler())
      else {
        mapaApi.enquadrarArea()
        publicarStatusInicial()
      }
      await abrirImovelPorId(imovelId)
      return
    }

    mapaApi.enquadrarArea()
    publicarStatusInicial()
  }

  mostrarAviso('Carregando imóveis…')
  await montarImoveis(await carregarImoveis())

  // Recarrega o JSON se o arquivo surgir depois, sem bloquear a interface.
  window.setTimeout(async () => {
    if (todosImoveis.length) return
    const novamente = await carregarImoveis()
    if (!novamente.length) return
    await montarImoveis(novamente)
  }, 2500)
}

iniciar()
