import fs from 'node:fs';
import path from 'node:path';
import { all, get, run } from '../lib/db.mjs';
import { notFound, forbidden } from '../lib/http.mjs';
import { validate } from '../lib/validate.mjs';
import { TEMAS_DDS, CATEGORIAS_BIBLIOTECA } from '../lib/constants.mjs';
import { assertObra, audit, obrasDoUsuario, addDays, today } from '../lib/util.mjs';
import { gerarDds } from '../lib/dds-templates.mjs';
import { fatoresTodos } from '../lib/analytics.mjs';

export const MATERIAIS_DIR = path.resolve(process.cwd(), 'materiais');

export default function (r) {
  // ---- Biblioteca (pública para o site institucional)
  const bib = (c) => {
    let s = '1=1'; const p = [];
    if (c.query.categoria) { s += ' AND categoria=?'; p.push(c.query.categoria); }
    if (c.query.q) { s += ' AND (titulo LIKE ? OR descricao LIKE ? OR conteudo LIKE ?)'; const q = `%${String(c.query.q).slice(0, 60)}%`; p.push(q, q, q); }
    return all(`SELECT id,categoria,titulo,descricao,conteudo,url,fonte FROM biblioteca WHERE ${s} ORDER BY categoria,ordem,id`, ...p);
  };
  r.get('/api/public/biblioteca', bib);
  r.get('/api/biblioteca', { auth: true }, bib);
  r.get('/api/public/materiais', () => {
    try { return fs.readdirSync(MATERIAIS_DIR).filter((f) => /\.(pdf|docx|pptx|xlsx|zip)$/i.test(f)).map((f) => ({ nome: f, url: `/materiais/${encodeURIComponent(f)}`, tamanho: fs.statSync(path.join(MATERIAIS_DIR, f)).size })); } catch { return []; }
  });
  const bSchema = { categoria: { t: 'enum', req: true, values: CATEGORIAS_BIBLIOTECA }, titulo: { t: 'str', req: true, min: 3, max: 160 }, descricao: { t: 'str', max: 400 }, conteudo: { t: 'str', max: 4000 }, url: { t: 'str', max: 300 }, fonte: { t: 'str', max: 300 } };
  const checkUrl = (d) => { if (d.url && !/^(https?:\/\/|\/)/i.test(d.url)) throw forbidden('O link deve começar com http://, https:// ou /.'); };
  r.post('/api/biblioteca', { auth: true, cap: 'library.edit' }, (c) => { const d = validate(c.body, bSchema); checkUrl(d); const x = run('INSERT INTO biblioteca(categoria,titulo,descricao,conteudo,url,fonte) VALUES(?,?,?,?,?,?)', d.categoria, d.titulo, d.descricao, d.conteudo, d.url, d.fonte); return { id: Number(x.lastInsertRowid) }; });
  r.put('/api/biblioteca/:id', { auth: true, cap: 'library.edit' }, (c) => { const d = validate(c.body, bSchema); checkUrl(d); run('UPDATE biblioteca SET categoria=?,titulo=?,descricao=?,conteudo=?,url=?,fonte=? WHERE id=?', d.categoria, d.titulo, d.descricao, d.conteudo, d.url, d.fonte, Number(c.params.id)); return { ok: true }; });
  r.delete('/api/biblioteca/:id', { auth: true, cap: 'library.edit' }, (c) => { run('DELETE FROM biblioteca WHERE id=?', Number(c.params.id)); return { ok: true }; });

  // ---- DDS
  const dSchema = { tema: { t: 'enum', req: true, values: TEMAS_DDS }, titulo: { t: 'str', req: true, min: 3, max: 160 }, objetivo: { t: 'str', req: true, max: 800 }, mensagem: { t: 'str', req: true, max: 1500 }, pergunta: { t: 'str', req: true, max: 500 }, orientacao: { t: 'str', req: true, max: 1000 }, fechamento: { t: 'str', req: true, max: 800 } };
  r.get('/api/dds', { auth: true }, (c) => {
    const ids = obrasDoUsuario(c.user);
    let s = `(d.obra_id IS NULL${ids.length ? ` OR d.obra_id IN (${ids.map(() => '?').join(',')})` : ''})`; const p = [...ids];
    if (c.query.tema) { s += ' AND d.tema=?'; p.push(c.query.tema); }
    return all(`SELECT d.*, u.nome autor FROM dds d LEFT JOIN users u ON u.id=d.criado_por WHERE ${s} ORDER BY d.atualizado_em DESC`, ...p);
  });
  r.post('/api/dds/gerar', { auth: true, cap: 'dds.edit' }, (c) => {
    const d = validate(c.body, { tema: { t: 'enum', req: true, values: TEMAS_DDS }, obra_id: { t: 'int', min: 1 } });
    let dado = null;
    if (d.obra_id) { assertObra(c.user, d.obra_id); const f = fatoresTodos([d.obra_id], { from: addDays(today(), -30), to: today() }); if (!f.suprimido && f.lista[0]) dado = `nos últimos 30 dias, "${f.lista[0].fator}" foi o fator mais citado nos check-ins (${f.lista[0].pct}% dos registros). Use como ponto de partida da conversa, sem identificar pessoas.`; }
    return gerarDds(d.tema, dado);
  });
  r.post('/api/dds', { auth: true, cap: 'dds.edit' }, (c) => {
    const d = validate({ ...c.body }, { ...dSchema, obra_id: { t: 'int', min: 1 } }); if (d.obra_id) assertObra(c.user, d.obra_id);
    const x = run('INSERT INTO dds(tema,titulo,objetivo,mensagem,pergunta,orientacao,fechamento,obra_id,criado_por) VALUES(?,?,?,?,?,?,?,?,?)', d.tema, d.titulo, d.objetivo, d.mensagem, d.pergunta, d.orientacao, d.fechamento, d.obra_id, c.user.id);
    return { id: Number(x.lastInsertRowid) };
  });
  const own = (c) => { const id = Number(c.params.id); const x = get('SELECT * FROM dds WHERE id=?', id); if (!x) throw notFound(); if (x.criado_por !== c.user.id && !['admin', 'sst'].includes(c.user.role)) throw forbidden('Somente o autor, o SST ou o administrador podem alterar este roteiro.'); return id; };
  r.put('/api/dds/:id', { auth: true, cap: 'dds.edit' }, (c) => { const id = own(c); const d = validate(c.body, dSchema); run("UPDATE dds SET tema=?,titulo=?,objetivo=?,mensagem=?,pergunta=?,orientacao=?,fechamento=?,atualizado_em=datetime('now') WHERE id=?", d.tema, d.titulo, d.objetivo, d.mensagem, d.pergunta, d.orientacao, d.fechamento, id); return { ok: true }; });
  r.delete('/api/dds/:id', { auth: true, cap: 'dds.edit' }, (c) => { const id = own(c); run('DELETE FROM dds WHERE id=?', id); return { ok: true }; });

  // ---- Canais de apoio ("Preciso de ajuda") definidos pela empresa
  r.get('/api/apoio', { auth: true }, (c) => {
    const ids = obrasDoUsuario(c.user);
    return all(`SELECT * FROM canais_apoio WHERE obra_id IS NULL${ids.length ? ` OR obra_id IN (${ids.map(() => '?').join(',')})` : ''} ORDER BY ordem,id`, ...ids);
  });
  const cSchema = { obra_id: { t: 'int', min: 1 }, nome: { t: 'str', req: true, min: 3, max: 120 }, descricao: { t: 'str', max: 400 }, contato: { t: 'str', max: 200 } };
  r.post('/api/apoio', { auth: true, cap: 'registry.edit' }, (c) => { const d = validate(c.body, cSchema); if (d.obra_id) assertObra(c.user, d.obra_id); else if (c.user.obra_id) throw forbidden('Seu acesso é restrito a uma obra.'); const x = run('INSERT INTO canais_apoio(obra_id,nome,descricao,contato) VALUES(?,?,?,?)', d.obra_id, d.nome, d.descricao, d.contato); return { id: Number(x.lastInsertRowid) }; });
  r.put('/api/apoio/:id', { auth: true, cap: 'registry.edit' }, (c) => { const d = validate(c.body, cSchema); const x = get('SELECT * FROM canais_apoio WHERE id=?', Number(c.params.id)); if (!x) throw notFound(); if (x.obra_id) assertObra(c.user, x.obra_id); run('UPDATE canais_apoio SET nome=?,descricao=?,contato=? WHERE id=?', d.nome, d.descricao, d.contato, x.id); return { ok: true }; });
  r.delete('/api/apoio/:id', { auth: true, cap: 'registry.edit' }, (c) => { const x = get('SELECT * FROM canais_apoio WHERE id=?', Number(c.params.id)); if (!x) throw notFound(); if (x.obra_id) assertObra(c.user, x.obra_id); run('DELETE FROM canais_apoio WHERE id=?', x.id); return { ok: true }; });

  // ---- Configuração de privacidade
  r.get('/api/settings', { auth: true, cap: 'analytics.view' }, () => ({ min_grupo: Number(get("SELECT valor FROM config WHERE chave='min_grupo'")?.valor) || 5 }));
  r.put('/api/settings', { auth: true, cap: 'settings.edit' }, (c) => {
    const d = validate(c.body, { min_grupo: { t: 'int', req: true, min: 3, max: 30 } });
    run("INSERT INTO config(chave,valor) VALUES('min_grupo',?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor", String(d.min_grupo));
    audit(c.user, 'config_min_grupo', 'config', null, String(d.min_grupo), c.ip); return { ok: true };
  });
}
