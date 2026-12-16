#!/usr/bin/env node
/**
 * Gera o dataset de desenvolvimento da Sonhar Imóveis:
 * fotos locais, src/data/imoveis.json e src/data/pois-fallback.json.
 *
 * Uso: node scripts/gerar-dados.mjs
 */
import { existsSync } from 'node:fs'
import { mkdir, writeFile, readFile, access } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { spawn } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pipeline } from 'node:stream/promises'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const FOTOS_DIR = join(ROOT, 'public/assets/imoveis')
const IMOVEIS_PATH = join(ROOT, 'src/data/imoveis.json')
const POIS_PATH = join(ROOT, 'src/data/pois-fallback.json')
const OVERPASS_DUMP = join(ROOT, 'scripts/overpass-zona-sul.json')
const OVERPASS_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
]

const unsplash = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`
const pexels = (id) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1400`

/** Fotos royalty-free (Unsplash / Pexels). Ordem: 3 por imóvel. */
const FOTO_URLS = [
  unsplash('photo-1502672260266-1c1ef2d93688'),
  unsplash('photo-1560448204-e02f11c3d0e2'),
  unsplash('photo-1522708323590-d24dbb6b0267'),
  unsplash('photo-1493809842364-78817add7ffb'),
  unsplash('photo-1484154218962-a197022b5858'),
  unsplash('photo-1560448075-bb485b067938'),
  unsplash('photo-1505693416388-ac5ce068fe85'),
  unsplash('photo-1556912173-46c336c7fd55'),
  unsplash('photo-1600596542815-ffad4c1539a9'),
  unsplash('photo-1600585154340-be6161a56a0c'),
  unsplash('photo-1600607687939-ce8a6c25118c'),
  unsplash('photo-1600566753190-17f0baa2a6c3'),
  unsplash('photo-1600047509807-ba8f99d2cd0c'),
  unsplash('photo-1512917774080-9991f1c4c750'),
  unsplash('photo-1564013799919-ab600027ffc6'),
  unsplash('photo-1570129477492-45c003edd2be'),
  unsplash('photo-1580587771525-78b9dba3b914'),
  unsplash('photo-1613490493576-7fde63acd811'),
  unsplash('photo-1600585154526-990dced4db0d'),
  unsplash('photo-1600573472591-ee6b68d14c68'),
  unsplash('photo-1600210492486-724fe5c67fb0'),
  unsplash('photo-1600607687644-c7171b42498b'),
  unsplash('photo-1560448204-603b3fc33ddc'),
  unsplash('photo-1493663284031-b7e3aefcae8e'),
  unsplash('photo-1631679706909-1844bbd07221'),
  unsplash('photo-1616594039964-ae9021a400a0'),
  unsplash('photo-1556909114-f6e7ad7d3136'),
  unsplash('photo-1600585154084-4e5fe7c39198'),
  unsplash('photo-1600047509358-9dc75507daeb'),
  unsplash('photo-1568605114967-8130f3a36994'),
  unsplash('photo-1576941089067-2de3c901e126'),
  unsplash('photo-1449844908441-8829872d2607'),
  unsplash('photo-1605276374104-dee2a0ed3cd6'),
  unsplash('photo-1613977257363-707ba9348227'),
  unsplash('photo-1600566753086-00f18fb6b3ea'),
  unsplash('photo-1600585152220-90363fe7e115'),
  unsplash('photo-1600607687920-4e2a09cf159d'),
  unsplash('photo-1600566752355-35792bedcfea'),
  unsplash('photo-1600573472550-8090b5e0745e'),
  unsplash('photo-1600047509782-20d39509f26d'),
  unsplash('photo-1600585153490-76fb20a32601'),
  unsplash('photo-1600566752229-250ed79470c8'),
  unsplash('photo-1600210492493-0946911123ea'),
  unsplash('photo-1600607688969-a5bfcd646154'),
  unsplash('photo-1600585154363-67eb9e2e2099'),
  unsplash('photo-1600566752734-d0a0d0c0c0c0'),
  pexels(1571460),
  pexels(1571468),
  pexels(1571453),
  pexels(1643383),
  pexels(1643384),
  pexels(276724),
  pexels(271624),
  pexels(439227),
  pexels(1457842),
  pexels(323780),
  pexels(1080721),
  pexels(1396122),
  pexels(1918291),
  pexels(259588),
  pexels(2724749),
  pexels(2102587),
  pexels(3935333),
  pexels(2089698),
  pexels(106399),
  pexels(259962),
  pexels(186077),
  pexels(1571463),
  pexels(1571459),
  pexels(1571467),
  pexels(1571470),
  pexels(1571471),
  pexels(276583),
  pexels(271743),
  pexels(1648776),
  pexels(2029667),
  pexels(2121121),
  pexels(2251247),
  pexels(2462015),
  pexels(2635038),
  pexels(2988860),
  pexels(3144580),
  pexels(3797991),
  pexels(5824883),
  pexels(5997993),
  pexels(6186814),
  pexels(6782567),
  pexels(7031406),
  pexels(7533760),
  pexels(8135492),
  unsplash('photo-1618221195710-dd6b41faaea6'),
  unsplash('photo-1616486338812-3dadae4b4ace'),
  unsplash('photo-1616137466211-f939a420be84'),
  unsplash('photo-1600210491892-03d54c0aaf87'),
  unsplash('photo-1600607687644-aac4c3eac7f4'),
  unsplash('photo-1600566753086-00f18fb6b3ea'),
  unsplash('photo-1502672023488-70e25813eb80'),
  unsplash('photo-1560185007-cde436f6a4d0'),
  unsplash('photo-1560185127-6ed189bf02f4'),
  unsplash('photo-1600047509807-ba8f99d2cd0c'),
  unsplash('photo-1600585154340-be6161a56a0c'),
  pexels(6585759),
  pexels(6585760),
  pexels(6489118),
  pexels(6489083),
  pexels(7534555),
  pexels(8135496),
  pexels(7031412),
  pexels(6898859),
  pexels(7195739),
  pexels(90317),
  pexels(1029599),
  pexels(1571452)
]

const IMOVEIS = [
  {
    id: 1,
    titulo: 'Apartamento frente-mar em Ponta Negra',
    finalidade: 'alugar',
    tipo: 'apartamento',
    bairro: 'Ponta Negra',
    cidade: 'Natal',
    endereco: 'Rua das Tartarugas, 142',
    lat: -5.8746,
    lng: -35.1789,
    preco: 4800,
    condominio: 920,
    area: 86,
    quartos: 2,
    banheiros: 2,
    vagas: 1,
    descricao: 'Apartamento iluminado a poucos minutos da praia, com varanda e vista parcial do mar.',
    comodidades: ['Varanda', 'Piscina', 'Portaria 24h', 'Elevador', 'Área gourmet'],
    destaque: true
  },
  {
    id: 2,
    titulo: 'Cobertura duplex na orla de Ponta Negra',
    finalidade: 'comprar',
    tipo: 'apartamento',
    bairro: 'Ponta Negra',
    cidade: 'Natal',
    endereco: 'Rua dos Corais, 58',
    lat: -5.8812,
    lng: -35.1794,
    preco: 980000,
    condominio: 1450,
    area: 142,
    quartos: 3,
    banheiros: 3,
    vagas: 2,
    descricao: 'Cobertura com terraço amplo, churrasqueira privativa e fácil acesso ao calçadão.',
    comodidades: ['Terraço', 'Churrasqueira', 'Piscina', 'Academia', '2 vagas'],
    destaque: true
  },
  {
    id: 3,
    titulo: 'Casa térrea com quintal em Ponta Negra',
    finalidade: 'alugar',
    tipo: 'casa',
    bairro: 'Ponta Negra',
    cidade: 'Natal',
    endereco: 'Rua do Coqueiral, 310',
    lat: -5.8769,
    lng: -35.1851,
    preco: 4200,
    condominio: 0,
    area: 160,
    quartos: 3,
    banheiros: 2,
    vagas: 2,
    descricao: 'Casa ventilada, quintal arborizado e rua tranquila próxima a padarias e escolas.',
    comodidades: ['Quintal', 'Área de serviço', 'Garagem coberta', 'Churrasqueira'],
    destaque: false
  },
  {
    id: 4,
    titulo: 'Studio mobiliado perto da Vila de Ponta Negra',
    finalidade: 'alugar',
    tipo: 'apartamento',
    bairro: 'Ponta Negra',
    cidade: 'Natal',
    endereco: 'Travessa do Farol, 27',
    lat: -5.8854,
    lng: -35.1808,
    preco: 2200,
    condominio: 480,
    area: 38,
    quartos: 1,
    banheiros: 1,
    vagas: 1,
    descricao: 'Studio mobiliado, ideal para quem busca praticidade e vida a pé no bairro.',
    comodidades: ['Mobiliado', 'Ar-condicionado', 'Portaria 24h', 'Elevador'],
    destaque: false
  },
  {
    id: 5,
    titulo: 'Casa em condomínio fechado em Ponta Negra',
    finalidade: 'comprar',
    tipo: 'casa',
    bairro: 'Ponta Negra',
    cidade: 'Natal',
    endereco: 'Rua das Andorinhas, 88',
    lat: -5.8721,
    lng: -35.1876,
    preco: 1250000,
    condominio: 780,
    area: 220,
    quartos: 4,
    banheiros: 4,
    vagas: 3,
    descricao: 'Casa ampla em condomínio, com suíte master, piscina e espaço gourmet.',
    comodidades: ['Piscina', 'Suíte master', 'Espaço gourmet', 'Condomínio fechado', 'Área de lazer'],
    destaque: true
  },
  {
    id: 6,
    titulo: 'Apartamento 3 quartos em Ponta Negra',
    finalidade: 'comprar',
    tipo: 'apartamento',
    bairro: 'Ponta Negra',
    cidade: 'Natal',
    endereco: 'Rua Poço da Panela, 205',
    lat: -5.8798,
    lng: -35.1824,
    preco: 620000,
    condominio: 710,
    area: 98,
    quartos: 3,
    banheiros: 2,
    vagas: 2,
    descricao: 'Planta bem distribuída, sala em dois ambientes e condomínio com lazer completo.',
    comodidades: ['Piscina', 'Salão de festas', 'Playground', 'Elevador', 'Portaria 24h'],
    destaque: false
  },
  {
    id: 7,
    titulo: 'Apartamento 2 quartos no alto de Ponta Negra',
    finalidade: 'alugar',
    tipo: 'apartamento',
    bairro: 'Ponta Negra',
    cidade: 'Natal',
    endereco: 'Rua da Jangada, 76',
    lat: -5.8878,
    lng: -35.1836,
    preco: 3100,
    condominio: 640,
    area: 72,
    quartos: 2,
    banheiros: 2,
    vagas: 1,
    descricao: 'Unidade no 6º andar, com sol da manhã e comércio de bairro na porta.',
    comodidades: ['Varanda', 'Elevador', 'Playground', 'Bicicletário'],
    destaque: false
  },
  {
    id: 8,
    titulo: 'Casa duplex com área gourmet em Ponta Negra',
    finalidade: 'alugar',
    tipo: 'casa',
    bairro: 'Ponta Negra',
    cidade: 'Natal',
    endereco: 'Rua das Dunas, 419',
    lat: -5.8818,
    lng: -35.1862,
    preco: 6800,
    condominio: 0,
    area: 190,
    quartos: 4,
    banheiros: 3,
    vagas: 2,
    descricao: 'Duplex recém-pintado, suíte com closet e área gourmet nos fundos.',
    comodidades: ['Área gourmet', 'Closet', 'Quintal', 'Ar-condicionado', 'Escritório'],
    destaque: false
  },
  {
    id: 9,
    titulo: 'Apartamento com varanda em Capim Macio',
    finalidade: 'alugar',
    tipo: 'apartamento',
    bairro: 'Capim Macio',
    cidade: 'Natal',
    endereco: 'Rua Serra do Mel, 154',
    lat: -5.8496,
    lng: -35.2048,
    preco: 2800,
    condominio: 590,
    area: 68,
    quartos: 2,
    banheiros: 2,
    vagas: 1,
    descricao: 'Apartamento bem localizado, próximo a escolas, mercados e à Roberto Freire.',
    comodidades: ['Varanda', 'Elevador', 'Portaria 24h', 'Salão de festas'],
    destaque: true
  },
  {
    id: 10,
    titulo: 'Casa ampla em Capim Macio',
    finalidade: 'comprar',
    tipo: 'casa',
    bairro: 'Capim Macio',
    cidade: 'Natal',
    endereco: 'Rua Monte das Gameleiras, 92',
    lat: -5.8544,
    lng: -35.2096,
    preco: 890000,
    condominio: 0,
    area: 210,
    quartos: 4,
    banheiros: 3,
    vagas: 3,
    descricao: 'Casa de família com jardim frontal, sala ampla e três vagas na garagem.',
    comodidades: ['Jardim', 'Escritório', 'Área de serviço', 'Churrasqueira', '3 vagas'],
    destaque: false
  },
  {
    id: 11,
    titulo: 'Apartamento 3 suítes em Capim Macio',
    finalidade: 'comprar',
    tipo: 'apartamento',
    bairro: 'Capim Macio',
    cidade: 'Natal',
    endereco: 'Rua Serra de Santana, 61',
    lat: -5.8513,
    lng: -35.2064,
    preco: 740000,
    condominio: 860,
    area: 110,
    quartos: 3,
    banheiros: 3,
    vagas: 2,
    descricao: 'Três suítes, cozinha planejada e lazer completo no condomínio.',
    comodidades: ['3 suítes', 'Cozinha planejada', 'Piscina', 'Academia', 'Espaço kids'],
    destaque: true
  },
  {
    id: 12,
    titulo: 'Casa térrea para alugar em Capim Macio',
    finalidade: 'alugar',
    tipo: 'casa',
    bairro: 'Capim Macio',
    cidade: 'Natal',
    endereco: 'Rua Vale do Açu, 228',
    lat: -5.8561,
    lng: -35.2118,
    preco: 3500,
    condominio: 0,
    area: 145,
    quartos: 3,
    banheiros: 2,
    vagas: 2,
    descricao: 'Casa térrea com quintal e fácil acesso a padarias e restaurantes do bairro.',
    comodidades: ['Quintal', 'Garagem', 'Área de serviço', 'Pet friendly'],
    destaque: false
  },
  {
    id: 13,
    titulo: 'Apartamento 1 quarto em Capim Macio',
    finalidade: 'alugar',
    tipo: 'apartamento',
    bairro: 'Capim Macio',
    cidade: 'Natal',
    endereco: 'Rua Serra do Martins, 19',
    lat: -5.8478,
    lng: -35.2086,
    preco: 1950,
    condominio: 420,
    area: 46,
    quartos: 1,
    banheiros: 1,
    vagas: 1,
    descricao: 'Opção compacta e econômica, com portaria e vaga coberta.',
    comodidades: ['Portaria 24h', 'Vaga coberta', 'Elevador', 'Lavanderia coletiva'],
    destaque: false
  },
  {
    id: 14,
    titulo: 'Apartamento garden em Capim Macio',
    finalidade: 'comprar',
    tipo: 'apartamento',
    bairro: 'Capim Macio',
    cidade: 'Natal',
    endereco: 'Rua Serra da Formiga, 133',
    lat: -5.8532,
    lng: -35.2037,
    preco: 510000,
    condominio: 680,
    area: 92,
    quartos: 2,
    banheiros: 2,
    vagas: 2,
    descricao: 'Garden com quintal privativo, dois quartos e condomínio arborizado.',
    comodidades: ['Garden', 'Quintal privativo', 'Piscina', 'Churrasqueira coletiva'],
    destaque: false
  },
  {
    id: 15,
    titulo: 'Casa em condomínio em Nova Parnamirim',
    finalidade: 'alugar',
    tipo: 'casa',
    bairro: 'Nova Parnamirim',
    cidade: 'Parnamirim',
    endereco: 'Rua dos Ipês, 45',
    lat: -5.8854,
    lng: -35.2048,
    preco: 3200,
    condominio: 450,
    area: 130,
    quartos: 3,
    banheiros: 2,
    vagas: 2,
    descricao: 'Casa em condomínio com área de lazer, segurança e ruas internas tranquilas.',
    comodidades: ['Condomínio fechado', 'Piscina coletiva', 'Playground', 'Portaria 24h'],
    destaque: true
  },
  {
    id: 16,
    titulo: 'Apartamento novo em Nova Parnamirim',
    finalidade: 'comprar',
    tipo: 'apartamento',
    bairro: 'Nova Parnamirim',
    cidade: 'Parnamirim',
    endereco: 'Rua Campo das Flores, 180',
    lat: -5.8886,
    lng: -35.2016,
    preco: 365000,
    condominio: 390,
    area: 62,
    quartos: 2,
    banheiros: 2,
    vagas: 1,
    descricao: 'Empreendimento recente, planta funcional e condomínio com área gourmet.',
    comodidades: ['Área gourmet', 'Elevador', 'Playground', 'Bicicletário'],
    destaque: false
  },
  {
    id: 17,
    titulo: 'Casa com piscina em Nova Parnamirim',
    finalidade: 'comprar',
    tipo: 'casa',
    bairro: 'Nova Parnamirim',
    cidade: 'Parnamirim',
    endereco: 'Rua Bosque das Palmeiras, 72',
    lat: -5.8868,
    lng: -35.2094,
    preco: 780000,
    condominio: 520,
    area: 240,
    quartos: 4,
    banheiros: 4,
    vagas: 3,
    descricao: 'Casa de alto padrão com piscina, suíte com closet e varanda gourmet.',
    comodidades: ['Piscina', 'Closet', 'Varanda gourmet', 'Escritório', 'Jardim'],
    destaque: true
  },
  {
    id: 18,
    titulo: 'Casa térrea em rua calma de Nova Parnamirim',
    finalidade: 'alugar',
    tipo: 'casa',
    bairro: 'Nova Parnamirim',
    cidade: 'Parnamirim',
    endereco: 'Rua Recanto Verde, 96',
    lat: -5.8912,
    lng: -35.2066,
    preco: 2700,
    condominio: 0,
    area: 120,
    quartos: 3,
    banheiros: 2,
    vagas: 2,
    descricao: 'Casa térrea arejada, quintal com espaço para pets e vizinhança residencial.',
    comodidades: ['Quintal', 'Pet friendly', 'Garagem', 'Área de serviço'],
    destaque: false
  },
  {
    id: 19,
    titulo: 'Apartamento 2 quartos em Nova Parnamirim',
    finalidade: 'alugar',
    tipo: 'apartamento',
    bairro: 'Nova Parnamirim',
    cidade: 'Parnamirim',
    endereco: 'Rua Parque dos Eucaliptos, 34',
    lat: -5.8838,
    lng: -35.2112,
    preco: 1850,
    condominio: 350,
    area: 55,
    quartos: 2,
    banheiros: 1,
    vagas: 1,
    descricao: 'Apartamento prático, próximo a escolas e ao comércio de Nova Parnamirim.',
    comodidades: ['Portaria', 'Playground', 'Salão de festas'],
    destaque: false
  },
  {
    id: 20,
    titulo: 'Casa duplex em Nova Parnamirim',
    finalidade: 'comprar',
    tipo: 'casa',
    bairro: 'Nova Parnamirim',
    cidade: 'Parnamirim',
    endereco: 'Rua Alameda das Acácias, 118',
    lat: -5.8888,
    lng: -35.2108,
    preco: 620000,
    condominio: 0,
    area: 175,
    quartos: 3,
    banheiros: 3,
    vagas: 2,
    descricao: 'Duplex com três suítes, sala integrada e churrasqueira nos fundos.',
    comodidades: ['3 suítes', 'Churrasqueira', 'Sala integrada', 'Lavabo'],
    destaque: false
  },
  {
    id: 21,
    titulo: 'Apartamento próximo à UFRN em Lagoa Nova',
    finalidade: 'comprar',
    tipo: 'apartamento',
    bairro: 'Lagoa Nova',
    cidade: 'Natal',
    endereco: 'Rua Bosque da Lagoa, 240',
    lat: -5.8264,
    lng: -35.2091,
    preco: 455000,
    condominio: 620,
    area: 78,
    quartos: 2,
    banheiros: 2,
    vagas: 1,
    descricao: 'Boa opção para quem estuda ou trabalha na região da UFRN e da Prudente.',
    comodidades: ['Elevador', 'Portaria 24h', 'Academia', 'Bicicletário'],
    destaque: false
  },
  {
    id: 22,
    titulo: 'Casa residencial em Lagoa Nova',
    finalidade: 'alugar',
    tipo: 'casa',
    bairro: 'Lagoa Nova',
    cidade: 'Natal',
    endereco: 'Rua dos Tororós, 67',
    lat: -5.8296,
    lng: -35.2138,
    preco: 3900,
    condominio: 0,
    area: 155,
    quartos: 3,
    banheiros: 2,
    vagas: 2,
    descricao: 'Casa em rua residencial, com escritório e fácil acesso a hospitais da região.',
    comodidades: ['Escritório', 'Quintal', 'Garagem coberta', 'Ar-condicionado'],
    destaque: false
  },
  {
    id: 23,
    titulo: 'Apartamento 3 quartos em Lagoa Nova',
    finalidade: 'alugar',
    tipo: 'apartamento',
    bairro: 'Lagoa Nova',
    cidade: 'Natal',
    endereco: 'Rua Jardim Universitário, 512',
    lat: -5.8251,
    lng: -35.2114,
    preco: 3400,
    condominio: 740,
    area: 94,
    quartos: 3,
    banheiros: 2,
    vagas: 2,
    descricao: 'Apartamento espaçoso, condomínio com lazer e comércio variado ao redor.',
    comodidades: ['Piscina', 'Salão de festas', 'Elevador', '2 vagas'],
    destaque: false
  },
  {
    id: 24,
    titulo: 'Apartamento alto padrão em Candelária',
    finalidade: 'comprar',
    tipo: 'apartamento',
    bairro: 'Candelária',
    cidade: 'Natal',
    endereco: 'Rua Jardim Candelária, 89',
    lat: -5.8407,
    lng: -35.2144,
    preco: 820000,
    condominio: 980,
    area: 118,
    quartos: 3,
    banheiros: 3,
    vagas: 2,
    descricao: 'Unidade reformada, vista livre e condomínio com academia e piscina.',
    comodidades: ['Vista livre', 'Academia', 'Piscina', 'Varanda gourmet', 'Portaria 24h'],
    destaque: true
  },
  {
    id: 25,
    titulo: 'Casa com jardim em Candelária',
    finalidade: 'comprar',
    tipo: 'casa',
    bairro: 'Candelária',
    cidade: 'Natal',
    endereco: 'Rua Recanto da Paz, 41',
    lat: -5.8439,
    lng: -35.2182,
    preco: 1100000,
    condominio: 0,
    area: 260,
    quartos: 4,
    banheiros: 4,
    vagas: 3,
    descricao: 'Casa ampla em Candelária, com jardim, escritório e área gourmet coberta.',
    comodidades: ['Jardim', 'Escritório', 'Área gourmet', 'Dependência', '3 vagas'],
    destaque: false
  },
  {
    id: 26,
    titulo: 'Casa em condomínio no Pitimbu',
    finalidade: 'alugar',
    tipo: 'casa',
    bairro: 'Pitimbu',
    cidade: 'Natal',
    endereco: 'Rua Lagoa do Pitimbu, 53',
    lat: -5.8668,
    lng: -35.2306,
    preco: 4500,
    condominio: 610,
    area: 180,
    quartos: 3,
    banheiros: 3,
    vagas: 2,
    descricao: 'Casa em condomínio arborizado, com lazer e segurança 24 horas.',
    comodidades: ['Condomínio fechado', 'Piscina coletiva', 'Quadra', 'Portaria 24h'],
    destaque: false
  },
  {
    id: 27,
    titulo: 'Apartamento 2 quartos no Pitimbu',
    finalidade: 'comprar',
    tipo: 'apartamento',
    bairro: 'Pitimbu',
    cidade: 'Natal',
    endereco: 'Rua dos Cajueiros, 170',
    lat: -5.8694,
    lng: -35.2342,
    preco: 298000,
    condominio: 410,
    area: 64,
    quartos: 2,
    banheiros: 2,
    vagas: 1,
    descricao: 'Apartamento com bom custo-benefício, perto de escolas e padarias do Pitimbu.',
    comodidades: ['Elevador', 'Playground', 'Salão de festas', 'Portaria'],
    destaque: false
  },
  {
    id: 28,
    titulo: 'Apartamento 2 quartos em Neópolis',
    finalidade: 'alugar',
    tipo: 'apartamento',
    bairro: 'Neópolis',
    cidade: 'Natal',
    endereco: 'Rua das Acácias, 101',
    lat: -5.8658,
    lng: -35.2096,
    preco: 2400,
    condominio: 510,
    area: 70,
    quartos: 2,
    banheiros: 2,
    vagas: 1,
    descricao: 'Apartamento silencioso, com varanda e comércio de bairro a poucos metros.',
    comodidades: ['Varanda', 'Elevador', 'Portaria 24h', 'Área de lazer'],
    destaque: false
  },
  {
    id: 29,
    titulo: 'Casa térrea em Neópolis',
    finalidade: 'comprar',
    tipo: 'casa',
    bairro: 'Neópolis',
    cidade: 'Natal',
    endereco: 'Rua dos Ipês Amarelos, 28',
    lat: -5.8684,
    lng: -35.2124,
    preco: 695000,
    condominio: 0,
    area: 168,
    quartos: 3,
    banheiros: 2,
    vagas: 2,
    descricao: 'Casa térrea bem conservada, com quintal e rua residencial em Neópolis.',
    comodidades: ['Quintal', 'Garagem', 'Área de serviço', 'Churrasqueira'],
    destaque: false
  },
  {
    id: 30,
    titulo: 'Apartamento com vista livre em Nova Descoberta',
    finalidade: 'comprar',
    tipo: 'apartamento',
    bairro: 'Nova Descoberta',
    cidade: 'Natal',
    endereco: 'Rua Alto da Colina, 315',
    lat: -5.8274,
    lng: -35.1978,
    preco: 540000,
    condominio: 690,
    area: 84,
    quartos: 3,
    banheiros: 2,
    vagas: 1,
    descricao: 'Apartamento no alto do bairro, com vista livre e fácil acesso à Salgado Filho.',
    comodidades: ['Vista livre', 'Elevador', 'Portaria 24h', 'Salão de festas'],
    destaque: false
  }
]

const PRECO_FAIXAS = {
  'alugar:apartamento': [1800, 6500],
  'alugar:casa': [2500, 9000],
  'comprar:apartamento': [280000, 1200000],
  'comprar:casa': [450000, 1800000]
}

function existe(caminho) {
  return access(caminho).then(() => true).catch(() => false)
}

function ehJpeg(buffer) {
  return buffer.length > 24 && buffer[0] === 0xff && buffer[1] === 0xd8
}

async function baixarFoto(url, destino) {
  const resposta = await fetch(url, {
    headers: {
      'User-Agent': 'SonharImoveisAcademic/1.0 (dataset academico; download local)',
      Accept: 'image/jpeg,image/*;q=0.8'
    },
    redirect: 'follow'
  })
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`)
  const buffer = Buffer.from(await resposta.arrayBuffer())
  if (!ehJpeg(buffer) && !(buffer[0] === 0x89 && buffer[1] === 0x50)) {
    throw new Error('resposta não é imagem')
  }
  await writeFile(destino, buffer)
}

function ffmpegPlaceholder(destino, titulo) {
  const texto = titulo.replace(/[:\\']/g, ' ').slice(0, 42)
  const args = [
    '-y',
    '-f', 'lavfi',
    '-i', 'color=c=0x0B2340:s=1200x800:d=1',
    '-vf',
    `drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='${texto}':fontcolor=0xE8DCC7:fontsize=36:x=(w-text_w)/2:y=(h-text_h)/2`,
    '-frames:v', '1',
    destino
  ]
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', args, { stdio: 'ignore' })
    proc.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}`))))
    proc.on('error', reject)
  })
}

async function mapPool(items, limite, worker) {
  const saida = new Array(items.length)
  let indice = 0
  async function proximo() {
    while (indice < items.length) {
      const atual = indice++
      saida[atual] = await worker(items[atual], atual)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limite, items.length) }, proximo))
  return saida
}

function validarImovel(imovel) {
  const faixa = PRECO_FAIXAS[`${imovel.finalidade}:${imovel.tipo}`]
  if (!faixa) throw new Error(`Faixa ausente para ${imovel.id}`)
  if (imovel.preco < faixa[0] || imovel.preco > faixa[1]) {
    throw new Error(`Preço fora da faixa em ${imovel.id}: ${imovel.preco}`)
  }
  if (imovel.bairro === 'Nova Parnamirim' && imovel.cidade !== 'Parnamirim') {
    throw new Error(`Cidade inválida em ${imovel.id}`)
  }
  if (imovel.bairro !== 'Nova Parnamirim' && imovel.cidade !== 'Natal') {
    throw new Error(`Cidade inválida em ${imovel.id}`)
  }
  if (imovel.bairro === 'Ponta Negra' && imovel.lng > -35.175) {
    throw new Error(`Pin de Ponta Negra no mar: ${imovel.id}`)
  }
}

function tipoDoElemento(tags = {}) {
  const amenity = String(tags.amenity || '').toLowerCase()
  const shop = String(tags.shop || '').toLowerCase()
  if (amenity === 'school' || amenity === 'kindergarten') return 'escola'
  if (amenity === 'hospital' || amenity === 'clinic') return 'hospital'
  if (amenity === 'fuel') return 'posto'
  if (shop === 'bakery') return 'padaria'
  if (amenity === 'restaurant') return 'restaurante'
  return null
}

function nomeDoElemento(tags = {}, tipo) {
  const nome = tags.name || tags['name:pt'] || tags.brand || tags.operator
  return nome ? String(nome).trim() : ''
}

function coordsDoElemento(el) {
  if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) return { lat: el.lat, lng: el.lon }
  if (el.center && Number.isFinite(el.center.lat) && Number.isFinite(el.center.lon)) {
    return { lat: el.center.lat, lng: el.center.lon }
  }
  return null
}

function nomeGenerico(nome) {
  const n = nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return ['pizzaria', 'restaurante', 'padaria', 'escola', 'hospital', 'posto', 'lanchonete'].includes(n)
}

function escolaIrrelevante(nome) {
  return /auto\s*escola|autoescola|\bcfc\b|reforco escolar/i.test(
    nome.normalize('NFD').replace(/\p{M}/gu, '')
  )
}

function normalizarPois(payload) {
  const elementos = Array.isArray(payload?.elements) ? payload.elements : []
  const vistos = new Set()
  const saida = []
  for (const el of elementos) {
    const tipo = tipoDoElemento(el.tags)
    const coords = coordsDoElemento(el)
    const nome = nomeDoElemento(el.tags, tipo)
    if (!tipo || !coords || !nome || nomeGenerico(nome)) continue
    if (tipo === 'escola' && escolaIrrelevante(nome)) continue
    const chave = `${tipo}|${coords.lat.toFixed(5)}|${coords.lng.toFixed(5)}|${nome}`
    if (vistos.has(chave)) continue
    vistos.add(chave)
    saida.push({
      nome,
      tipo,
      lat: Number(coords.lat.toFixed(6)),
      lng: Number(coords.lng.toFixed(6))
    })
  }
  saida.sort((a, b) => a.tipo.localeCompare(b.tipo) || a.nome.localeCompare(b.nome, 'pt-BR'))
  return saida
}

async function consultarOverpass() {
  const query = `[out:json][timeout:60];
(
  nwr["amenity"="school"](-5.96,-35.30,-5.80,-35.14);
  nwr["amenity"="kindergarten"](-5.96,-35.30,-5.80,-35.14);
  nwr["amenity"="hospital"](-5.96,-35.30,-5.80,-35.14);
  nwr["amenity"="clinic"](-5.96,-35.30,-5.80,-35.14);
  nwr["amenity"="fuel"](-5.96,-35.30,-5.80,-35.14);
  nwr["shop"="bakery"](-5.96,-35.30,-5.80,-35.14);
  nwr["amenity"="restaurant"](-5.96,-35.30,-5.80,-35.14);
);
out center tags;`

  for (const url of OVERPASS_URLS) {
    try {
      const resposta = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'SonharImoveisAcademic/1.0'
        },
        body: `data=${encodeURIComponent(query)}`
      })
      if (!resposta.ok) continue
      const json = await resposta.json()
      if (Array.isArray(json.elements) && json.elements.length) {
        await writeFile(OVERPASS_DUMP, JSON.stringify(json))
        return json
      }
    } catch {
      // tenta o próximo endpoint
    }
  }
  return null
}

async function carregarOverpass() {
  if (await existe(OVERPASS_DUMP)) {
    try {
      const dump = JSON.parse(await readFile(OVERPASS_DUMP, 'utf8'))
      if (Array.isArray(dump.elements) && dump.elements.length) return dump
    } catch {
      // dump inválido: consulta de novo
    }
  }
  return consultarOverpass()
}

const POIS_CURADOS = [
  { nome: 'CEI Romualdo Galvão', tipo: 'escola', lat: -5.81614, lng: -35.20993 },
  { nome: 'Hospital do Coração', tipo: 'hospital', lat: -5.82414, lng: -35.20691 },
  { nome: 'Hospital e Maternidade Promater', tipo: 'hospital', lat: -5.82368, lng: -35.21614 },
  { nome: 'Hapvida Zona Sul', tipo: 'hospital', lat: -5.85701, lng: -35.21201 },
  { nome: 'Hospital Regional Deoclécio Marques', tipo: 'hospital', lat: -5.91353, lng: -35.27167 },
  { nome: 'Posto Madre Teresa', tipo: 'posto', lat: -5.84592, lng: -35.2166 },
  { nome: 'Panificadora Pão na Hora', tipo: 'padaria', lat: -5.8308, lng: -35.20797 },
  { nome: 'Cantina La Nonna', tipo: 'restaurante', lat: -5.82055, lng: -35.20755 }
]

async function gerarFotos() {
  await mkdir(FOTOS_DIR, { recursive: true })
  const existentes = IMOVEIS.every((imovel) =>
    [1, 2, 3].every((n) => {
      const nome = `imovel-${String(imovel.id).padStart(2, '0')}-${n}.jpg`
      return existsSync(join(FOTOS_DIR, nome))
    })
  )
  if (existentes) {
    return {
      fotosPorImovel: IMOVEIS.map((imovel) =>
        [1, 2, 3].map((n) => `/assets/imoveis/imovel-${String(imovel.id).padStart(2, '0')}-${n}.jpg`)
      ),
      baixadas: 90,
      placeholders: 0,
      tentativas: 0,
      reutilizadas: true
    }
  }

  const urlsUnicas = [...new Set(FOTO_URLS)]
  const baixadas = []
  let placeholders = 0

  const resultados = await mapPool(urlsUnicas, 6, async (url, i) => {
    const tmp = join(FOTOS_DIR, `_tmp-${String(i).padStart(3, '0')}.jpg`)
    try {
      await baixarFoto(url, tmp)
      const buf = await readFile(tmp)
      if (!ehJpeg(buf) && buf[0] !== 0x89) throw new Error('arquivo inválido')
      return tmp
    } catch {
      return null
    }
  })

  for (const caminho of resultados) {
    if (caminho) baixadas.push(caminho)
  }

  const fotosPorImovel = []
  let cursor = 0
  for (const imovel of IMOVEIS) {
    const fotos = []
    for (let n = 1; n <= 3; n += 1) {
      const destinoNome = `imovel-${String(imovel.id).padStart(2, '0')}-${n}.jpg`
      const destino = join(FOTOS_DIR, destinoNome)
      if (cursor < baixadas.length) {
        const origem = baixadas[cursor++]
        const buf = await readFile(origem)
        await writeFile(destino, buf)
      } else {
        await ffmpegPlaceholder(destino, imovel.titulo)
        placeholders += 1
      }
      fotos.push(`/assets/imoveis/${destinoNome}`)
    }
    fotosPorImovel.push(fotos)
  }

  // remove temporários
  const { readdir, unlink } = await import('node:fs/promises')
  for (const nome of await readdir(FOTOS_DIR)) {
    if (nome.startsWith('_tmp-')) await unlink(join(FOTOS_DIR, nome))
  }

  return { fotosPorImovel, baixadas: baixadas.length, placeholders, tentativas: urlsUnicas.length }
}

async function main() {
  await mkdir(join(ROOT, 'src/data'), { recursive: true })
  await mkdir(FOTOS_DIR, { recursive: true })

  for (const imovel of IMOVEIS) validarImovel(imovel)

  const fotosInfo = await gerarFotos()
  const imoveis = IMOVEIS.map((imovel, i) => ({
    ...imovel,
    fotos: fotosInfo.fotosPorImovel[i]
  }))

  await writeFile(IMOVEIS_PATH, `${JSON.stringify(imoveis, null, 2)}\n`)

  const overpass = await carregarOverpass()
  let pois = overpass ? normalizarPois(overpass) : []
  let fontePoi = overpass ? 'overpass' : 'curado'
  if (pois.length < 20) {
    pois = POIS_CURADOS
    fontePoi = 'curado'
  }
  await writeFile(POIS_PATH, `${JSON.stringify(pois, null, 2)}\n`)

  const contagem = (chave) =>
    imoveis.reduce((acc, item) => {
      acc[item[chave]] = (acc[item[chave]] || 0) + 1
      return acc
    }, {})

  const poisPorTipo = pois.reduce((acc, poi) => {
    acc[poi.tipo] = (acc[poi.tipo] || 0) + 1
    return acc
  }, {})

  console.log(JSON.stringify({
    imoveis: imoveis.length,
    porBairro: contagem('bairro'),
    porFinalidade: contagem('finalidade'),
    porTipo: contagem('tipo'),
    fotos: fotosInfo,
    pois: pois.length,
    poisPorTipo,
    fontePoi,
    arquivos: [IMOVEIS_PATH, POIS_PATH, FOTOS_DIR]
  }, null, 2))
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
