import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { hashPassword } from './password.js'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS colaboradores (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  telefone TEXT,
  cargo TEXT NOT NULL DEFAULT 'corretor' CHECK (cargo IN ('admin', 'corretor')),
  creci TEXT,
  senha_hash TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessoes (
  id TEXT PRIMARY KEY,
  colaborador_id INTEGER NOT NULL,
  expira_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clientes (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT,
  telefone TEXT,
  interesse TEXT CHECK (interesse IN ('comprar', 'alugar', 'ambos')),
  observacao TEXT,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS imoveis (
  id INTEGER PRIMARY KEY,
  titulo TEXT NOT NULL,
  finalidade TEXT NOT NULL,
  tipo TEXT NOT NULL,
  bairro TEXT NOT NULL,
  cidade TEXT NOT NULL DEFAULT 'Natal',
  endereco TEXT,
  lat REAL,
  lng REAL,
  preco REAL,
  condominio REAL DEFAULT 0,
  area REAL,
  quartos INTEGER,
  banheiros INTEGER,
  vagas INTEGER,
  descricao TEXT,
  comodidades TEXT,
  destaque INTEGER DEFAULT 0,
  fotos TEXT,
  criado_por INTEGER,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rascunhos (
  id TEXT PRIMARY KEY,
  colaborador_id INTEGER,
  payload TEXT,
  fotos TEXT,
  expira_em TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessoes_colaborador ON sessoes (colaborador_id);
`

let sqlite

export function dataDir() {
  const bruto = process.env.DATA_DIR
  if (!bruto || !String(bruto).trim()) return path.resolve(process.cwd(), 'data')
  return path.resolve(String(bruto).trim())
}

function caminhoCatalogo() {
  const candidatos = [
    path.resolve(process.cwd(), 'src/data/imoveis.json'),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/imoveis.json'),
  ]
  return candidatos.find((arquivo) => existsSync(arquivo)) || null
}

function contar(db, tabela) {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).get()
  return Number(row?.n || 0)
}

function semearAdministrador(db) {
  if (contar(db, 'colaboradores') > 0) return
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const senha = process.env.ADMIN_PASSWORD
  if (!email || !senha) {
    console.warn('Nenhum colaborador cadastrado. Defina ADMIN_EMAIL e ADMIN_PASSWORD para criar o administrador.')
    return
  }
  db.prepare(`
    INSERT INTO colaboradores (nome, email, telefone, cargo, creci, senha_hash, ativo, criado_em)
    VALUES (?, ?, NULL, 'admin', NULL, ?, 1, ?)
  `).run('Administrador', email, hashPassword(senha), new Date().toISOString())
  console.log(`Administrador inicial criado (${email}).`)
}

function semearImoveis(db) {
  if (contar(db, 'imoveis') > 0) return
  const arquivo = caminhoCatalogo()
  if (!arquivo) {
    console.warn('src/data/imoveis.json não encontrado; catálogo inicial não foi importado.')
    return
  }
  const dados = JSON.parse(readFileSync(arquivo, 'utf8'))
  if (!Array.isArray(dados)) throw new Error(`Catálogo inválido: ${arquivo}`)
  const insert = db.prepare(`
    INSERT INTO imoveis (
      id, titulo, finalidade, tipo, bairro, cidade, endereco, lat, lng,
      preco, condominio, area, quartos, banheiros, vagas, descricao,
      comodidades, destaque, fotos, criado_por, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const criadoEm = new Date().toISOString()
  db.exec('BEGIN')
  try {
    for (const item of dados) {
      insert.run(
        item.id,
        item.titulo,
        item.finalidade,
        item.tipo,
        item.bairro,
        item.cidade || 'Natal',
        item.endereco ?? null,
        item.lat ?? null,
        item.lng ?? null,
        item.preco ?? null,
        item.condominio ?? 0,
        item.area ?? null,
        item.quartos ?? null,
        item.banheiros ?? null,
        item.vagas ?? null,
        item.descricao ?? null,
        JSON.stringify(item.comodidades ?? []),
        item.destaque ? 1 : 0,
        JSON.stringify(item.fotos ?? []),
        null,
        criadoEm,
      )
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
  console.log(`Catálogo importado: ${dados.length} imóveis.`)
}

function abrir() {
  const dir = dataDir()
  mkdirSync(path.join(dir, 'uploads', 'imoveis'), { recursive: true })
  mkdirSync(path.join(dir, 'uploads', 'rascunhos'), { recursive: true })
  const db = new DatabaseSync(path.join(dir, 'sonhar.db'))
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA busy_timeout = 5000')
  db.exec(SCHEMA)
  semearAdministrador(db)
  semearImoveis(db)
  return db
}

export function getDb() {
  if (!sqlite) sqlite = abrir()
  return sqlite
}
