import { all, get, run, tx } from '../lib/db.mjs';
import { bad, conflict, forbidden, notFound } from '../lib/http.mjs';
import { validate } from '../lib/validate.mjs';
import { hashPassword } from '../lib/security.mjs';
import { assertObra, audit, obrasDoUsuario } from '../lib/util.mjs';

const obraDe = { fase: 'SELECT obra_id FROM fases WHERE id=?', frente: 'SELECT f.obra_id FROM frentes fr JOIN fases f ON f.id=fr.fase_id WHERE fr.id=?', equipe: 'SELECT f.obra_id FROM equipes e JOIN frentes fr ON fr.id=e.frente_id JOIN fases f ON f.id=fr.fase_id WHERE e.id=?' };
function obraOf(kind, id) { const r = get(obraDe[kind], id); if (!r) throw notFound(); return r.obra_id; }
const temCheckins = (col, id) => get(`SELECT COUNT(*) n FROM checkins WHERE ${col}=?`, id).n > 0;

export default function (r) {
  const V = { cap: 'registry.view', auth: true }; const E = { cap: 'registry.edit', auth: true };

  r.get('/api/obras', V, (c) => {
    const ids = obrasDoUsuario(c.user);
    if (!ids.length) return [];
    return all(`SELECT o.*, u.nome responsavel_nome,
      (SELECT COUNT(*) FROM fases WHERE obra_id=o.id) fases,
      (SELECT COUNT(*) FROM users t JOIN equipes e ON e.id=t.equipe_id JOIN frentes fr ON fr.id=e.frente_id JOIN fases f ON f.id=fr.fase_id WHERE t.role='trabalhador' AND f.obra_id=o.id) trabalhadores
      FROM obras o LEFT JOIN users u ON u.id=o.responsavel_id WHERE o.id IN (${ids.map(() => '?').join(',')}) ORDER BY o.demo DESC, o.id`, ...ids);
  });
  const obraSchema = { nome: { t: 'str', req: true, min: 3, max: 120 }, endereco: { t: 'str', max: 200 }, status: { t: 'enum', values: ['ativa', 'pausada', 'concluida'], def: 'ativa' }, responsavel_id: { t: 'int', min: 1 } };
  const checkResp = (id) => { if (id && !get("SELECT id FROM users WHERE id=? AND role<>'trabalhador'", id)) throw bad('Responsável inválido.', { responsavel_id: 'Selecione um usuário da gestão/SST.' }); };
  r.post('/api/obras', E, (c) => {
    const d = validate(c.body, obraSchema); checkResp(d.responsavel_id);
    const res = run('INSERT INTO obras(nome,endereco,status,responsavel_id,demo) VALUES(?,?,?,?,0)', d.nome, d.endereco, d.status, d.responsavel_id);
    audit(c.user, 'obra_criada', 'obras', res.lastInsertRowid, d.nome, c.ip);
    return { id: Number(res.lastInsertRowid) };
  });
  r.put('/api/obras/:id', E, (c) => {
    const id = assertObra(c.user, c.params.id); const d = validate(c.body, obraSchema); checkResp(d.responsavel_id);
    run('UPDATE obras SET nome=?,endereco=?,status=?,responsavel_id=? WHERE id=?', d.nome, d.endereco, d.status, d.responsavel_id, id);
    audit(c.user, 'obra_editada', 'obras', id, d.nome, c.ip); return { ok: true };
  });
  r.delete('/api/obras/:id', E, (c) => {
    const id = assertObra(c.user, c.params.id);
    if (temCheckins('obra_id', id) || get('SELECT COUNT(*) n FROM riscos WHERE obra_id=?', id).n || get('SELECT COUNT(*) n FROM acoes WHERE obra_id=?', id).n) throw conflict('A obra possui check-ins, riscos ou ações registrados. Altere o status para "concluída" em vez de excluir.');
    tx(() => { run("DELETE FROM users WHERE role='trabalhador' AND equipe_id IN (SELECT e.id FROM equipes e JOIN frentes fr ON fr.id=e.frente_id JOIN fases f ON f.id=fr.fase_id WHERE f.obra_id=?)", id); run('DELETE FROM diario WHERE obra_id=?', id); run('DELETE FROM obras WHERE id=?', id); });
    audit(c.user, 'obra_excluida', 'obras', id, null, c.ip); return { ok: true };
  });

  // Árvore OBRA → FASE → FRENTE → EQUIPE → TRABALHADORES (cadastro; não contém respostas)
  r.get('/api/obras/:id/arvore', V, (c) => {
    const id = assertObra(c.user, c.params.id);
    const obra = get('SELECT * FROM obras WHERE id=?', id);
    const fases = all('SELECT * FROM fases WHERE obra_id=? ORDER BY ordem,id', id);
    const frentes = all('SELECT fr.* FROM frentes fr JOIN fases f ON f.id=fr.fase_id WHERE f.obra_id=? ORDER BY fr.id', id);
    const equipes = all('SELECT e.*, u.nome responsavel_nome FROM equipes e JOIN frentes fr ON fr.id=e.frente_id JOIN fases f ON f.id=fr.fase_id LEFT JOIN users u ON u.id=e.responsavel_id WHERE f.obra_id=? ORDER BY e.id', id);
    const trabs = all(`SELECT u.id,u.nome,u.email,u.funcao,u.ativo,u.equipe_id FROM users u JOIN equipes e ON e.id=u.equipe_id JOIN frentes fr ON fr.id=e.frente_id JOIN fases f ON f.id=fr.fase_id WHERE u.role='trabalhador' AND f.obra_id=? ORDER BY u.nome`, id);
    return { obra, fases: fases.map((f) => ({ ...f, frentes: frentes.filter((x) => x.fase_id === f.id).map((fr) => ({ ...fr, equipes: equipes.filter((e) => e.frente_id === fr.id).map((e) => ({ ...e, trabalhadores: trabs.filter((t) => t.equipe_id === e.id) })) })) })) };
  });
  r.get('/api/responsaveis', V, () => all("SELECT id,nome,role FROM users WHERE role<>'trabalhador' AND ativo=1 ORDER BY nome"));

  // Fases
  const fSchema = { obra_id: { t: 'int', req: true, min: 1 }, nome: { t: 'str', req: true, min: 2, max: 80 }, ordem: { t: 'int', min: 0, max: 99, def: 0 } };
  r.post('/api/fases', E, (c) => { const d = validate(c.body, fSchema); assertObra(c.user, d.obra_id); const res = run('INSERT INTO fases(obra_id,nome,ordem) VALUES(?,?,?)', d.obra_id, d.nome, d.ordem ?? 0); audit(c.user, 'fase_criada', 'fases', res.lastInsertRowid, d.nome, c.ip); return { id: Number(res.lastInsertRowid) }; });
  r.put('/api/fases/:id', E, (c) => { const id = Number(c.params.id); assertObra(c.user, obraOf('fase', id)); const d = validate(c.body, { nome: fSchema.nome, ordem: fSchema.ordem }); run('UPDATE fases SET nome=?,ordem=? WHERE id=?', d.nome, d.ordem ?? 0, id); return { ok: true }; });
  r.delete('/api/fases/:id', E, (c) => { const id = Number(c.params.id); assertObra(c.user, obraOf('fase', id)); if (temCheckins('fase_id', id)) throw conflict('A fase possui check-ins registrados e não pode ser excluída.'); if (get('SELECT COUNT(*) n FROM users u JOIN equipes e ON e.id=u.equipe_id JOIN frentes fr ON fr.id=e.frente_id WHERE fr.fase_id=?', id).n) throw conflict('Remova ou transfira os trabalhadores das equipes desta fase antes de excluí-la.'); run('DELETE FROM fases WHERE id=?', id); return { ok: true }; });
  // Frentes
  r.post('/api/frentes', E, (c) => { const d = validate(c.body, { fase_id: { t: 'int', req: true, min: 1 }, nome: { t: 'str', req: true, min: 2, max: 80 } }); assertObra(c.user, obraOf('fase', d.fase_id)); const res = run('INSERT INTO frentes(fase_id,nome) VALUES(?,?)', d.fase_id, d.nome); return { id: Number(res.lastInsertRowid) }; });
  r.put('/api/frentes/:id', E, (c) => { const id = Number(c.params.id); assertObra(c.user, obraOf('frente', id)); const d = validate(c.body, { nome: { t: 'str', req: true, min: 2, max: 80 } }); run('UPDATE frentes SET nome=? WHERE id=?', d.nome, id); return { ok: true }; });
  r.delete('/api/frentes/:id', E, (c) => { const id = Number(c.params.id); assertObra(c.user, obraOf('frente', id)); if (temCheckins('frente_id', id)) throw conflict('A frente possui check-ins registrados e não pode ser excluída.'); if (get('SELECT COUNT(*) n FROM users u JOIN equipes e ON e.id=u.equipe_id WHERE e.frente_id=?', id).n) throw conflict('Remova ou transfira os trabalhadores desta frente antes de excluí-la.'); run('DELETE FROM frentes WHERE id=?', id); return { ok: true }; });
  // Equipes
  const eSchema = { nome: { t: 'str', req: true, min: 2, max: 80 }, responsavel_id: { t: 'int', min: 1 } };
  r.post('/api/equipes', E, (c) => { const d = validate(c.body, { frente_id: { t: 'int', req: true, min: 1 }, ...eSchema }); assertObra(c.user, obraOf('frente', d.frente_id)); checkResp(d.responsavel_id); const res = run('INSERT INTO equipes(frente_id,nome,responsavel_id) VALUES(?,?,?)', d.frente_id, d.nome, d.responsavel_id); return { id: Number(res.lastInsertRowid) }; });
  r.put('/api/equipes/:id', E, (c) => { const id = Number(c.params.id); assertObra(c.user, obraOf('equipe', id)); const d = validate(c.body, eSchema); checkResp(d.responsavel_id); run('UPDATE equipes SET nome=?,responsavel_id=? WHERE id=?', d.nome, d.responsavel_id, id); return { ok: true }; });
  r.delete('/api/equipes/:id', E, (c) => { const id = Number(c.params.id); assertObra(c.user, obraOf('equipe', id)); if (temCheckins('equipe_id', id)) throw conflict('A equipe possui check-ins registrados e não pode ser excluída.'); if (get('SELECT COUNT(*) n FROM users WHERE equipe_id=?', id).n) throw conflict('Remova ou transfira os trabalhadores desta equipe antes de excluí-la.'); run('DELETE FROM equipes WHERE id=?', id); return { ok: true }; });

  // Trabalhadores (cadastro)
  const tSchema = { nome: { t: 'str', req: true, min: 2, max: 120 }, email: { t: 'email', req: true }, funcao: { t: 'str', max: 80 }, equipe_id: { t: 'int', req: true, min: 1 }, ativo: { t: 'bool', def: true }, senha: { t: 'str', min: 8, max: 100 } };
  r.post('/api/trabalhadores', E, (c) => {
    const d = validate(c.body, tSchema); assertObra(c.user, obraOf('equipe', d.equipe_id));
    if (!d.senha) throw bad('Informe uma senha inicial (mínimo 8 caracteres).', { senha: 'Obrigatória.' });
    if (get('SELECT id FROM users WHERE email=?', d.email)) throw conflict('Já existe um usuário com este e-mail.', { email: 'E-mail já cadastrado.' });
    const res = run("INSERT INTO users(email,nome,senha_hash,role,ativo,equipe_id,funcao) VALUES(?,?,?,'trabalhador',?,?,?)", d.email, d.nome, hashPassword(d.senha), +d.ativo, d.equipe_id, d.funcao);
    audit(c.user, 'trabalhador_criado', 'users', res.lastInsertRowid, null, c.ip); return { id: Number(res.lastInsertRowid) };
  });
  r.put('/api/trabalhadores/:id', E, (c) => {
    const id = Number(c.params.id); const u = get("SELECT * FROM users WHERE id=? AND role='trabalhador'", id); if (!u) throw notFound();
    assertObra(c.user, obraOf('equipe', u.equipe_id));
    const d = validate(c.body, tSchema); assertObra(c.user, obraOf('equipe', d.equipe_id));
    if (get('SELECT id FROM users WHERE email=? AND id<>?', d.email, id)) throw conflict('Já existe um usuário com este e-mail.', { email: 'E-mail já cadastrado.' });
    run('UPDATE users SET nome=?,email=?,funcao=?,equipe_id=?,ativo=? WHERE id=?', d.nome, d.email, d.funcao, d.equipe_id, +d.ativo, id);
    if (d.senha) run('UPDATE users SET senha_hash=? WHERE id=?', hashPassword(d.senha), id);
    return { ok: true };
  });
}
