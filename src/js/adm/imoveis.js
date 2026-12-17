/**
 * Imóveis: lista, assistente de cadastro (ficha, marca d'água, texto) e edição.
 */

import { api, capturar, sessaoExpirou } from './api.js'
import { aoEnviar, cabecalho, campo, criarAlerta, criarAviso, el, falhaLista, tabela } from './dom.js'
import { criarGradeFicha, formDataDaFicha, lerFicha, validarFotos } from './ficha.js'
import {
  formatarPreco,
  listaFotos,
  numeroOuNulo,
  rotuloFinalidade,
  rotuloTipo,
  textoOuVazio,
  urlFoto
} from './formatos.js'

function gradeFotos(urls, titulo) {
  if (!urls.length) {
    return el('p', { class: 'adm-vazio', text: 'Nenhuma foto disponível.' })
  }
  return el(
    'ul',
    { class: 'adm-fotos' },
    urls.map((url, indice) => {
      const segura = urlFoto(url)
      const legenda = titulo ? `Foto ${indice + 1} de ${titulo}` : `Foto ${indice + 1}`
      if (!segura) return el('li', {}, [el('span', { class: 'adm-foto-falha', text: 'Foto indisponível' })])
      const img = el('img', {
        src: segura,
        alt: legenda,
        loading: 'lazy',
        decoding: 'async'
      })
      img.addEventListener('error', () => {
        img.replaceWith(el('span', { class: 'adm-foto-falha', text: 'Foto indisponível' }))
      })
      return el('li', {}, [img])
    })
  )
}

export function montarListaImoveis({ onNovo, onEditar, onSessao, recado }) {
  const alerta = criarAlerta()
  const ok = criarAviso('adm-ok')
  if (recado) ok.mostrar(recado)
  const lista = el('div', { class: 'adm-card' })

  const novo = el('button', { type: 'button', class: 'btn btn-gold', text: 'Novo imóvel' })
  novo.addEventListener('click', onNovo)

  async function carregar() {
    lista.replaceChildren(el('p', { class: 'adm-vazio', text: 'Carregando imóveis…' }))
    try {
      const dados = await api('/api/admin/imoveis')
      if (!Array.isArray(dados)) throw new Error('A resposta do servidor não trouxe uma lista.')
      desenhar(dados)
    } catch (erro) {
      if (sessaoExpirou(erro)) {
        onSessao()
        return
      }
      const mensagem = erro instanceof Error ? erro.message : 'Não foi possível carregar os imóveis.'
      lista.replaceChildren(falhaLista(mensagem, () => void carregar()))
    }
  }

  function desenhar(itens) {
    if (!itens.length) {
      lista.replaceChildren(el('p', { class: 'adm-vazio', text: 'Nenhum imóvel cadastrado.' }))
      return
    }
    lista.replaceChildren(
      tabela(
        'Imóveis cadastrados',
        ['Título', 'Finalidade', 'Tipo', 'Bairro', 'Preço', 'Ações'],
        itens.map((imovel) => {
          const titulo = textoOuVazio(imovel.titulo) || 'Imóvel sem título'
          const editar = el('button', {
            type: 'button',
            class: 'btn-miudo',
            text: 'Editar',
            'aria-label': `Editar ${titulo}`
          })
          const excluir = el('button', {
            type: 'button',
            class: 'btn-miudo btn-miudo-perigo',
            text: 'Excluir',
            'aria-label': `Excluir ${titulo}`
          })
          editar.addEventListener('click', () => onEditar(imovel))
          excluir.addEventListener('click', () => void remover(imovel, excluir))
          return [
            titulo,
            rotuloFinalidade(imovel.finalidade),
            rotuloTipo(imovel.tipo),
            textoOuVazio(imovel.bairro),
            formatarPreco(imovel),
            el('div', { class: 'adm-acoes' }, [editar, excluir])
          ]
        })
      )
    )
  }

  async function remover(imovel, botao) {
    const titulo = textoOuVazio(imovel.titulo) || 'este imóvel'
    if (!window.confirm(`Excluir o imóvel "${titulo}"? Esta ação não pode ser desfeita.`)) return
    ok.limpar()
    alerta.limpar()
    await aoEnviar(botao, 'Excluindo…', async () => {
      try {
        await api(`/api/admin/imoveis/${encodeURIComponent(imovel.id)}`, { method: 'DELETE' })
        ok.mostrar('Imóvel excluído.')
        await carregar()
      } catch (erro) {
        capturar(erro, alerta, onSessao)
      }
    })
  }

  void carregar()

  return el('section', {}, [
    cabecalho('Painel', 'Imóveis', 'Carteira publicada no site.', novo),
    ok.node,
    alerta.node,
    lista
  ])
}

export function montarAssistente({ onVoltar, onPublicado, onSessao }) {
  const alerta = criarAlerta()
  const status = el('p', { class: 'adm-status', hidden: true, role: 'status' })
  const passo2 = el('div', { class: 'adm-card adm-form-card', hidden: true })
  let fichaSalva = null

  const botaoContinuar = el('button', { class: 'btn btn-gold', type: 'submit', text: 'Continuar' })
  const botaoCancelar = el('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancelar' })
  botaoCancelar.addEventListener('click', onVoltar)

  const form = el('form', { class: 'adm-card adm-form-card adm-form' }, [
    criarGradeFicha({}, { fotos: true }),
    status,
    el('div', { class: 'adm-form-acoes' }, [botaoContinuar, botaoCancelar])
  ])

  const cabeca = cabecalho(
    'Passo 1 de 2',
    'Ficha e fotos',
    'As fotos recebem a marca d\'água antes da publicação.'
  )

  function definirPasso(numero) {
    const kicker = cabeca.querySelector('.section-kicker')
    const titulo = cabeca.querySelector('h1')
    const lead = cabeca.querySelector('.adm-lead')
    if (numero === 2) {
      if (kicker) kicker.textContent = 'Passo 2 de 2'
      if (titulo) titulo.textContent = 'Título e descrição'
      if (lead) lead.textContent = 'Confira as fotos com a marca d\'água e ajuste o texto antes de publicar.'
      form.hidden = true
      passo2.hidden = false
      return
    }
    if (kicker) kicker.textContent = 'Passo 1 de 2'
    if (titulo) titulo.textContent = 'Ficha e fotos'
    if (lead) lead.textContent = 'As fotos recebem a marca d\'água antes da publicação.'
    passo2.hidden = true
    form.hidden = false
  }

  function desenharPasso2(dados) {
    const fotos = listaFotos(dados.fotos)
    const aviso = textoOuVazio(dados.aviso)
    const tituloInicial = textoOuVazio(dados.titulo)
    const titulo = el('input', {
      type: 'text',
      name: 'titulo',
      required: true,
      value: tituloInicial
    })
    const descricao = el('textarea', {
      name: 'descricao',
      rows: '6',
      value: textoOuVazio(dados.descricao)
    })
    const publicar = el('button', { class: 'btn btn-gold', type: 'submit', text: 'Cadastrar imóvel' })
    const voltar = el('button', { class: 'btn btn-ghost', type: 'button', text: 'Voltar à ficha' })
    voltar.addEventListener('click', () => {
      alerta.limpar()
      definirPasso(1)
    })

    const formPublicar = el('form', { class: 'adm-form' }, [
      aviso ? el('p', { class: 'adm-aviso', role: 'status', text: aviso }) : null,
      el('h2', { text: 'Fotos com marca d\'água' }),
      fotos.length
        ? gradeFotos(fotos, tituloInicial)
        : el('p', { class: 'adm-vazio', text: 'Nenhuma foto foi devolvida. Volte e envie novamente.' }),
      fotos.length ? el('p', { class: 'adm-ajuda', text: 'Marca d\'água aplicada.' }) : null,
      campo('Título', titulo, { obrigatorio: true }),
      campo('Descrição', descricao),
      el('div', { class: 'adm-form-acoes' }, [publicar, voltar])
    ])

    formPublicar.addEventListener('submit', (evento) => {
      evento.preventDefault()
      void aoEnviar(publicar, 'Cadastrando…', async () => {
        alerta.limpar()
        const corpo = {
          ...fichaSalva,
          rascunhoId: dados.id,
          titulo: titulo.value.trim(),
          descricao: descricao.value.trim()
        }
        try {
          await api('/api/admin/imoveis', { method: 'POST', json: corpo })
          onPublicado('Imóvel cadastrado.')
        } catch (erro) {
          capturar(erro, alerta, onSessao)
        }
      })
    })

    passo2.replaceChildren(formPublicar)
    definirPasso(2)
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    passo2.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' })
    titulo.focus()
  }

  form.addEventListener('submit', (evento) => {
    evento.preventDefault()
    alerta.limpar()
    const entrada = form.querySelector('input[type="file"][name="fotos"]')
    const erroFotos = validarFotos(entrada)
    if (erroFotos) {
      alerta.mostrar(erroFotos)
      entrada?.focus()
      return
    }
    void aoEnviar(botaoContinuar, 'Tratando as fotos…', async () => {
      fichaSalva = lerFicha(form)
      const fd = formDataDaFicha(form)
      status.hidden = false
      status.textContent =
        'Tratando as fotos… A marca d\'água e a sugestão de texto podem levar alguns segundos.'
      try {
        const dados = await api('/api/admin/imoveis/rascunho', { method: 'POST', body: fd })
        if (!dados || dados.id == null || dados.id === '') {
          alerta.mostrar('O servidor não devolveu o rascunho. Tente enviar as fotos novamente.')
          return
        }
        desenharPasso2(dados)
      } catch (erro) {
        capturar(erro, alerta, onSessao)
      } finally {
        if (status.isConnected) status.hidden = true
      }
    })
  })

  return el('section', {}, [cabeca, alerta.node, form, passo2])
}

export function montarEdicao({ imovel, onVoltar, onSalvo, onSessao }) {
  const alerta = criarAlerta()
  const fotos = listaFotos(imovel.fotos)
  const salvar = el('button', { class: 'btn btn-gold', type: 'submit', text: 'Salvar alterações' })
  const cancelar = el('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancelar' })
  cancelar.addEventListener('click', onVoltar)

  const form = el('form', { class: 'adm-card adm-form-card adm-form' }, [
    criarGradeFicha(imovel, { texto: true }),
    el('div', { class: 'adm-fotos-bloco' }, [
      el('h2', { text: 'Fotos' }),
      el('p', {
        class: 'adm-ajuda',
        text: fotos.length ? 'As fotos atuais serão mantidas.' : 'Este imóvel não tem fotos.'
      }),
      fotos.length ? gradeFotos(fotos, textoOuVazio(imovel.titulo)) : null
    ]),
    el('div', { class: 'adm-form-acoes' }, [salvar, cancelar])
  ])

  form.addEventListener('submit', (evento) => {
    evento.preventDefault()
    void aoEnviar(salvar, 'Salvando…', async () => {
      alerta.limpar()
      const ficha = lerFicha(form)
      const dados = new FormData(form)
      const corpo = {
        ...ficha,
        titulo: textoOuVazio(dados.get('titulo')),
        descricao: textoOuVazio(dados.get('descricao')),
        fotos
      }
      const lat = numeroOuNulo(imovel.lat)
      const lng = numeroOuNulo(imovel.lng)
      if (lat != null && lng != null) {
        corpo.lat = lat
        corpo.lng = lng
      }
      try {
        await api(`/api/admin/imoveis/${encodeURIComponent(imovel.id)}`, { method: 'PUT', json: corpo })
        onSalvo('Imóvel atualizado.')
      } catch (erro) {
        capturar(erro, alerta, onSessao)
      }
    })
  })

  return el('section', {}, [
    cabecalho('Imóvel', 'Editar imóvel', 'Atualize a ficha. As fotos atuais permanecem.'),
    alerta.node,
    form
  ])
}
