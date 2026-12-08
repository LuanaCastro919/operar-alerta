import { all, get, run } from './db.mjs';
import { forbidden, notFound } from './http.mjs';

export const TZ = () => process.env.APP_TZ || 'America/Recife';
export const today = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ() }).format(d);
export const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const mondayOf = (s) => { const d = new Date(s + 'T12:00:00Z'); const wd = (d.getUTCDay() + 6) % 7; return addDays(s, -wd); };
export const isoWeek = (s) => { // número da semana ISO
  const d = new Date(s + 'T12:00:00Z'); const dn = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - dn + 3);
  const y = d.getUTCFullYear(); const f = new Date(Date.UTC(y, 0, 4)); const fd = (f.getUTCDay() + 6) % 7;
  return { ano: y, semana: 1 + Math.round(((d - f) / 86400000 - 3 + fd) / 7) };
};

export function audit(user, acao, entidade, entidade_id, detalhe, ip) {
  try { run('INSERT INTO auditoria(usuario_id,acao,entidade,entidade_id,detalhe,ip) VALUES(?,?,?,?,?,?)', user?.id ?? null, acao, entidade, entidade_id ?? null, detalhe ? String(detalhe).slice(0, 300) : null, ip ?? null); } catch { /* auditoria nunca derruba a operação */ }
}

// Obras visíveis ao usuário (usuário vinculado a uma obra só enxerga ela)
export function obrasDoUsuario(user) {
  if (user.role === 'trabalhador') {
    const r = get('SELECT f.obra_id FROM equipes e JOIN frentes fr ON fr.id=e.frente_id JOIN fases f ON f.id=fr.fase_id WHERE e.id=?', user.equipe_id);
    return r ? [r.obra_id] : [];
  }
  if (user.obra_id) return [user.obra_id];
  return all('SELECT id FROM obras').map((o) => o.id);
}
export function assertObra(user, obraId) {
  const id = Number(obraId);
  if (!get('SELECT id FROM obras WHERE id=?', id)) throw notFound('Obra não encontrada.');
  if (!obrasDoUsuario(user).includes(id)) throw forbidden('Esta obra está fora do seu escopo de acesso.');
  return id;
}
// Valida se fase/frente pertencem à obra informada
export function assertHierarquia(obraId, faseId, frenteId) {
  if (faseId != null && !get('SELECT id FROM fases WHERE id=? AND obra_id=?', faseId, obraId)) throw forbidden('A fase não pertence à obra informada.');
  if (frenteId != null && !get('SELECT fr.id FROM frentes fr JOIN fases f ON f.id=fr.fase_id WHERE fr.id=? AND f.obra_id=?' + (faseId != null ? ' AND fr.fase_id=?' : ''), ...(faseId != null ? [frenteId, obraId, faseId] : [frenteId, obraId]))) throw forbidden('A frente não pertence à obra/fase informada.');
}
export function contextoDoTrabalhador(user) {
  return get(`SELECT e.id equipe_id, e.nome equipe, fr.id frente_id, fr.nome frente, f.id fase_id, f.nome fase, o.id obra_id, o.nome obra, o.demo
    FROM equipes e JOIN frentes fr ON fr.id=e.frente_id JOIN fases f ON f.id=fr.fase_id JOIN obras o ON o.id=f.obra_id WHERE e.id=?`, user.equipe_id);
}
