import { get, run, all } from '../lib/db.mjs';
import { HttpError, bad, forbidden } from '../lib/http.mjs';
import { validate } from '../lib/validate.mjs';
import { verifyPassword, hashPassword, signToken, loginLimiter } from '../lib/security.mjs';
import { ROLES, STAFF, capsFor, FATORES, MOTIVOS_DESLOCAMENTO, STATUS_ACAO, STATUS_RISCO, TEMAS_DDS, CATEGORIAS_BIBLIOTECA, NIVEIS_CONTROLE } from '../lib/constants.mjs';
import { audit, contextoDoTrabalhador } from '../lib/util.mjs';
import { getK } from '../lib/analytics.mjs';

export function publicUser(u) {
  const out = { id: u.id, nome: u.nome, email: u.email, role: u.role, roleLabel: ROLES[u.role], funcao: u.funcao, obra_id: u.obra_id, demo: !!u.demo, can: capsFor(u.role) };
  if (u.role === 'trabalhador') out.contexto = contextoDoTrabalhador(u);
  return out;
}
const cookie = (tok, maxAge) => `oa_session=${tok}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${process.env.COOKIE_SECURE === 'true' ? '; Secure' : ''}`;

export default function (r) {
  r.get('/api/health', (c) => ({ ok: true, hora: new Date().toISOString() }));
  r.get('/api/meta', () => ({
    roles: ROLES, staff: STAFF, fatores: FATORES, motivos: MOTIVOS_DESLOCAMENTO, statusAcao: STATUS_ACAO, statusRisco: STATUS_RISCO,
    temasDds: TEMAS_DDS, categoriasBiblioteca: CATEGORIAS_BIBLIOTECA, niveisControle: NIVEIS_CONTROLE, minGrupo: getK(),
  }));

  r.post('/api/auth/login', (c) => {
    const d = validate(c.body, { email: { t: 'email', req: true }, senha: { t: 'str', req: true, max: 200 } });
    const lim = loginLimiter(`${c.ip}|${d.email}`);
    if (lim.blocked) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.');
    const u = get('SELECT * FROM users WHERE email=?', d.email);
    if (!u || !u.ativo || !verifyPassword(d.senha, u.senha_hash)) { lim.fail(); audit(null, 'login_falhou', 'users', null, d.email, c.ip); throw new HttpError(401, 'E-mail ou senha incorretos.'); }
    lim.reset();
    audit(u, 'login', 'users', u.id, null, c.ip);
    const tok = signToken({ uid: u.id, role: u.role });
    c.setCookie = cookie(tok, 8 * 3600);
    return publicUser(u);
  });
  r.post('/api/auth/logout', (c) => { c.setCookie = cookie('', 0); return { ok: true }; });
  r.get('/api/me', { auth: true }, (c) => publicUser(c.user));
  r.get('/api/session', (c) => ({ user: c.user ? publicUser(c.user) : null }));
  r.put('/api/me/senha', { auth: true }, (c) => {
    const d = validate(c.body, { atual: { t: 'str', req: true }, nova: { t: 'str', req: true, min: 8, max: 100 } });
    if (!verifyPassword(d.atual, c.user.senha_hash)) throw bad('Senha atual incorreta.', { atual: 'Senha atual incorreta.' });
    run('UPDATE users SET senha_hash=? WHERE id=?', hashPassword(d.nova), c.user.id);
    audit(c.user, 'senha_alterada', 'users', c.user.id, null, c.ip);
    return { ok: true };
  });

  // ---- Administração de usuários
  const schema = {
    nome: { t: 'str', req: true, min: 2, max: 120 }, email: { t: 'email', req: true }, role: { t: 'enum', req: true, values: Object.keys(ROLES) },
    funcao: { t: 'str', max: 80 }, obra_id: { t: 'int', min: 1 }, equipe_id: { t: 'int', min: 1 }, ativo: { t: 'bool', def: true }, senha: { t: 'str', min: 8, max: 100 },
  };
  r.get('/api/users', { cap: 'users.manage' }, () => all(`SELECT u.id,u.nome,u.email,u.role,u.funcao,u.ativo,u.obra_id,u.equipe_id,u.demo,o.nome obra_nome FROM users u LEFT JOIN obras o ON o.id=u.obra_id ORDER BY u.role, u.nome`));
  r.post('/api/users', { cap: 'users.manage' }, (c) => {
    const d = validate(c.body, schema);
    if (!d.senha) throw bad('Informe uma senha inicial (mínimo 8 caracteres).', { senha: 'Obrigatória.' });
    if (get('SELECT id FROM users WHERE email=?', d.email)) throw new HttpError(409, 'Já existe um usuário com este e-mail.', { email: 'E-mail já cadastrado.' });
    if (d.role === 'trabalhador' && !d.equipe_id) throw bad('Trabalhador precisa estar vinculado a uma equipe.', { equipe_id: 'Obrigatória.' });
    const res = run('INSERT INTO users(email,nome,senha_hash,role,ativo,obra_id,equipe_id,funcao) VALUES(?,?,?,?,?,?,?,?)', d.email, d.nome, hashPassword(d.senha), d.role, +d.ativo, d.obra_id, d.role === 'trabalhador' ? d.equipe_id : null, d.funcao);
    audit(c.user, 'usuario_criado', 'users', res.lastInsertRowid, d.email, c.ip);
    return { id: Number(res.lastInsertRowid) };
  });
  r.put('/api/users/:id', { cap: 'users.manage' }, (c) => {
    const id = Number(c.params.id); const u = get('SELECT * FROM users WHERE id=?', id);
    if (!u) throw new HttpError(404, 'Usuário não encontrado.');
    const d = validate(c.body, schema);
    if (id === c.user.id && (!d.ativo || d.role !== 'admin')) throw bad('Você não pode desativar ou rebaixar a própria conta.');
    const dup = get('SELECT id FROM users WHERE email=? AND id<>?', d.email, id);
    if (dup) throw new HttpError(409, 'Já existe um usuário com este e-mail.', { email: 'E-mail já cadastrado.' });
    run('UPDATE users SET email=?,nome=?,role=?,ativo=?,obra_id=?,equipe_id=?,funcao=? WHERE id=?', d.email, d.nome, d.role, +d.ativo, d.obra_id, d.role === 'trabalhador' ? d.equipe_id : null, d.funcao, id);
    if (d.senha) run('UPDATE users SET senha_hash=? WHERE id=?', hashPassword(d.senha), id);
    audit(c.user, 'usuario_editado', 'users', id, null, c.ip);
    return { ok: true };
  });
}
