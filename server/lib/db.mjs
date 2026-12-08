import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

let db; const cache = new Map();
const norm = (p) => p.map((x) => (x === undefined ? null : typeof x === 'boolean' ? +x : x));
const st = (sql) => { let s = cache.get(sql); if (!s) { s = db.prepare(sql); cache.set(sql, s); } return s; };
export const all = (sql, ...p) => st(sql).all(...norm(p));
export const get = (sql, ...p) => st(sql).get(...norm(p));
export const run = (sql, ...p) => st(sql).run(...norm(p));
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  db = new DatabaseSync(file); cache.clear();
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  db.exec(SCHEMA);
  return db;
}
export const closeDb = () => db && db.close();

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, nome TEXT NOT NULL, senha_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('trabalhador','tecnico','sst','cipa','gestor','admin')),
  ativo INTEGER NOT NULL DEFAULT 1, obra_id INTEGER, equipe_id INTEGER, funcao TEXT, demo INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS obras(
  id INTEGER PRIMARY KEY, nome TEXT NOT NULL, endereco TEXT, status TEXT NOT NULL DEFAULT 'ativa',
  responsavel_id INTEGER REFERENCES users(id) ON DELETE SET NULL, demo INTEGER NOT NULL DEFAULT 0,
  criada_em TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS fases(
  id INTEGER PRIMARY KEY, obra_id INTEGER NOT NULL REFERENCES obras(id) ON DELETE CASCADE, nome TEXT NOT NULL, ordem INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS frentes(
  id INTEGER PRIMARY KEY, fase_id INTEGER NOT NULL REFERENCES fases(id) ON DELETE CASCADE, nome TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS equipes(
  id INTEGER PRIMARY KEY, frente_id INTEGER NOT NULL REFERENCES frentes(id) ON DELETE CASCADE, nome TEXT NOT NULL,
  responsavel_id INTEGER REFERENCES users(id) ON DELETE SET NULL);
CREATE TABLE IF NOT EXISTS contexto_confirmacoes(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL,
  equipe_id INTEGER, confirmado INTEGER NOT NULL, motivo TEXT, observacao TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(user_id, data));
CREATE TABLE IF NOT EXISTS checkins(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  obra_id INTEGER NOT NULL, fase_id INTEGER NOT NULL, frente_id INTEGER NOT NULL, equipe_id INTEGER NOT NULL,
  data TEXT NOT NULL, nivel TEXT NOT NULL CHECK(nivel IN ('verde','amarelo','vermelho')),
  observacoes TEXT, divergente INTEGER NOT NULL DEFAULT 0, motivo_divergencia TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(user_id, data));
CREATE INDEX IF NOT EXISTS ix_checkins_obra_data ON checkins(obra_id, data);
CREATE INDEX IF NOT EXISTS ix_checkins_fase ON checkins(fase_id, data);
CREATE TABLE IF NOT EXISTS checkin_fatores(
  checkin_id INTEGER NOT NULL REFERENCES checkins(id) ON DELETE CASCADE, fator TEXT NOT NULL, PRIMARY KEY(checkin_id, fator));
CREATE TABLE IF NOT EXISTS riscos(
  id INTEGER PRIMARY KEY, obra_id INTEGER NOT NULL REFERENCES obras(id), fase_id INTEGER, frente_id INTEGER,
  fator TEXT NOT NULL, evidencias TEXT, probabilidade INTEGER NOT NULL, gravidade INTEGER NOT NULL,
  pontuacao INTEGER NOT NULL, nivel TEXT NOT NULL, medida TEXT, responsavel TEXT, prazo TEXT,
  status TEXT NOT NULL DEFAULT 'aberto', criado_por INTEGER, criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS acoes(
  id INTEGER PRIMARY KEY, risco_id INTEGER REFERENCES riscos(id) ON DELETE SET NULL,
  obra_id INTEGER NOT NULL REFERENCES obras(id), fase_id INTEGER, frente_id INTEGER,
  fator TEXT NOT NULL, evidencias TEXT, medida TEXT NOT NULL, nivel_controle INTEGER NOT NULL DEFAULT 1,
  responsavel TEXT, prazo TEXT, indicador TEXT, verificacao TEXT,
  status TEXT NOT NULL DEFAULT 'pendente', criado_por INTEGER,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')), atualizado_em TEXT NOT NULL DEFAULT (datetime('now')), concluida_em TEXT);
CREATE TABLE IF NOT EXISTS acao_historico(
  id INTEGER PRIMARY KEY, acao_id INTEGER NOT NULL REFERENCES acoes(id) ON DELETE CASCADE,
  usuario_id INTEGER, usuario_nome TEXT, de TEXT, para TEXT, nota TEXT, criado_em TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS diario(
  id INTEGER PRIMARY KEY, obra_id INTEGER NOT NULL REFERENCES obras(id), data TEXT NOT NULL, semana TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'observacao', titulo TEXT NOT NULL, descricao TEXT, fator TEXT,
  acao_id INTEGER REFERENCES acoes(id) ON DELETE SET NULL, responsavel TEXT, criado_por INTEGER,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS dds(
  id INTEGER PRIMARY KEY, tema TEXT NOT NULL, titulo TEXT NOT NULL, objetivo TEXT, mensagem TEXT, pergunta TEXT,
  orientacao TEXT, fechamento TEXT, obra_id INTEGER, criado_por INTEGER,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')), atualizado_em TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS biblioteca(
  id INTEGER PRIMARY KEY, categoria TEXT NOT NULL, titulo TEXT NOT NULL, descricao TEXT, conteudo TEXT, url TEXT, fonte TEXT, ordem INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS canais_apoio(
  id INTEGER PRIMARY KEY, obra_id INTEGER, nome TEXT NOT NULL, descricao TEXT, contato TEXT, ordem INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS config(chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS auditoria(
  id INTEGER PRIMARY KEY, usuario_id INTEGER, acao TEXT NOT NULL, entidade TEXT, entidade_id INTEGER, detalhe TEXT, ip TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')));
`;
