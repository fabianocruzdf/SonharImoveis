/**
 * Ficha do imóvel, compartilhada pelo rascunho e pela edição.
 */

import { BAIRROS } from '../filtros.js'
import { campo, campoCheck, el } from './dom.js'
import {
  comoBooleano,
  listaComodidades,
  numeroInteiro,
  numeroOuNulo,
  textoOuVazio,
  valorNumero
} from './formatos.js'

const MAX_FOTOS = 12
const MAX_BYTES = 8 * 1024 * 1024

const FINALIDADES = [
  { value: 'alugar', rotulo: 'Alugar' },
  { value: 'comprar', rotulo: 'Comprar' }
]

const TIPOS = [
  { value: 'apartamento', rotulo: 'Apartamento' },
  { value: 'casa', rotulo: 'Casa' }
]

function opcoes(lista, atual) {
  const itens = lista.map((item) => ({ ...item }))
  const valores = new Set(itens.map((item) => item.value))
  if (atual && !valores.has(atual)) itens.unshift({ value: atual, rotulo: atual })
  if (!atual) itens.unshift({ value: '', rotulo: 'Selecione', disabled: true })
  return itens
}

function selecionar(nome, atual, lista, { obrigatorio = false } = {}) {
  const node = el('select', { name: nome, required: obrigatorio })
  for (const item of opcoes(lista, atual)) {
    const option = el('option', { value: item.value, text: item.rotulo })
    if (item.disabled) option.disabled = true
    node.append(option)
  }
  node.value = atual || ''
  return node
}

function numero(nome, valor, { step = '1', inputmode = 'numeric' } = {}) {
  return el('input', {
    type: 'number',
    name: nome,
    min: '0',
    step,
    inputmode,
    value: valorNumero(valor)
  })
}

export function validarFotos(input) {
  const arquivos = [...(input?.files || [])]
  if (!arquivos.length) return 'Envie ao menos uma foto.'
  if (arquivos.length > MAX_FOTOS) return `Envie no máximo ${MAX_FOTOS} fotos.`
  if (arquivos.some((arquivo) => arquivo.size > MAX_BYTES)) return 'Cada foto pode ter no máximo 8 MB.'
  if (arquivos.some((arquivo) => arquivo.type && !arquivo.type.startsWith('image/'))) {
    return 'Envie apenas imagens.'
  }
  return ''
}

export function lerFicha(form) {
  const dados = new FormData(form)
  return {
    finalidade: textoOuVazio(dados.get('finalidade')),
    tipo: textoOuVazio(dados.get('tipo')),
    bairro: textoOuVazio(dados.get('bairro')),
    endereco: textoOuVazio(dados.get('endereco')),
    cidade: textoOuVazio(dados.get('cidade')) || 'Natal',
    preco: numeroOuNulo(dados.get('preco')),
    condominio: numeroOuNulo(dados.get('condominio')),
    area: numeroOuNulo(dados.get('area')),
    quartos: numeroInteiro(dados.get('quartos')),
    banheiros: numeroInteiro(dados.get('banheiros')),
    vagas: numeroInteiro(dados.get('vagas')),
    comodidades: listaComodidades(dados.get('comodidades')),
    destaque: comoBooleano(dados.get('destaque'))
  }
}

export function formDataDaFicha(form) {
  const fd = new FormData(form)
  fd.set('destaque', comoBooleano(fd.get('destaque')) ? 'true' : 'false')
  if (!textoOuVazio(fd.get('cidade'))) fd.set('cidade', 'Natal')
  return fd
}

export function criarGradeFicha(valores = {}, { texto = false, fotos = false } = {}) {
  const finalidade = textoOuVazio(valores.finalidade)
  const tipo = textoOuVazio(valores.tipo)
  const bairro = textoOuVazio(valores.bairro)
  const comodidades = listaComodidades(valores.comodidades).join(', ')

  const campos = []

  if (texto) {
    campos.push(
      campo(
        'Título',
        el('input', {
          type: 'text',
          name: 'titulo',
          required: true,
          value: textoOuVazio(valores.titulo)
        }),
        { obrigatorio: true, largo: true }
      ),
      campo(
        'Descrição',
        el('textarea', {
          name: 'descricao',
          rows: '5',
          value: textoOuVazio(valores.descricao)
        }),
        { largo: true }
      )
    )
  }

  campos.push(
    campo('Finalidade', selecionar('finalidade', finalidade, FINALIDADES, { obrigatorio: true }), {
      obrigatorio: true
    }),
    campo('Tipo', selecionar('tipo', tipo, TIPOS, { obrigatorio: true }), { obrigatorio: true }),
    campo(
      'Bairro',
      selecionar(
        'bairro',
        bairro,
        BAIRROS.map((nome) => ({ value: nome, rotulo: nome })),
        { obrigatorio: true }
      ),
      { obrigatorio: true }
    ),
    campo(
      'Cidade',
      el('input', {
        type: 'text',
        name: 'cidade',
        value: textoOuVazio(valores.cidade) || 'Natal'
      })
    ),
    campo(
      'Endereço',
      el('input', {
        type: 'text',
        name: 'endereco',
        value: textoOuVazio(valores.endereco),
        placeholder: 'Rua, número',
        autocomplete: 'street-address'
      }),
      { largo: true }
    ),
    campo('Preço', numero('preco', valores.preco, { step: '0.01', inputmode: 'decimal' })),
    campo('Condomínio', numero('condominio', valores.condominio, { step: '0.01', inputmode: 'decimal' })),
    campo('Área (m²)', numero('area', valores.area, { step: '0.01', inputmode: 'decimal' })),
    campo('Quartos', numero('quartos', valores.quartos)),
    campo('Banheiros', numero('banheiros', valores.banheiros)),
    campo('Vagas', numero('vagas', valores.vagas)),
    campo(
      'Comodidades',
      el('input', {
        type: 'text',
        name: 'comodidades',
        value: comodidades,
        placeholder: 'Varanda, piscina, portaria 24h'
      }),
      { largo: true, ajuda: 'Separe os itens por vírgula.' }
    ),
    campoCheck(
      'Destaque na página inicial',
      el('input', {
        type: 'checkbox',
        name: 'destaque',
        value: 'true',
        checked: comoBooleano(valores.destaque)
      })
    )
  )

  if (fotos) {
    campos.push(
      campo(
        'Fotos',
        el('input', {
          type: 'file',
          name: 'fotos',
          accept: 'image/*',
          multiple: true,
          required: true
        }),
        {
          obrigatorio: true,
          largo: true,
          ajuda: 'Até 12 imagens, 8 MB cada. A marca d\'água é aplicada ao continuar.'
        }
      )
    )
  }

  return el('div', { class: 'adm-grade' }, campos)
}
