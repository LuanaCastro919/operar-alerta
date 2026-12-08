import { all, get } from './db.mjs';
import { forbidden, bad } from './http.mjs';
import { addDays, today, mondayOf } from './util.mjs';
import { obrasDoUsuario } from './util.mjs';

export const getK = () => Math.max(3, Number(get("SELECT valor FROM config WHERE chave='min_grupo'")?.valor) || 5);

export function resolveObras(user, param) {
  const scope = obrasDoUsuario(user);
  const rows = all('SELECT id, demo FROM obras').filter((o) => scope.includes(o.id));
  if (param && /^\d+$/.test(String(param))) {
    const o = rows.find((r) => r.id === Number(param));
    if (!o) throw forbidden('Obra fora do seu escopo de acesso.');
    return { ids: [o.id], single: o.id, demo: o.demo };
  }
  const demo = param === 'all-real' ? 0 : param === 'all-demo' ? 1 : rows.some((r) => r.demo) ? 1 : 0;
  return { ids: rows.filter((r) => r.demo === demo).map((r) => r.id), single: null, demo };
}
export function parseFilters(q, defaultDays = 55) {
  const t = today();
  const f = { from: q.from || addDays(t, -defaultDays), to: q.to || t };
  for (const k of ['from', 'to']) if (!/^\d{4}-\d{2}-\d{2}$/.test(f[k])) throw bad(`Data inválida em "${k}".`);
  if (f.from > f.to) throw bad('O período inicial não pode ser posterior ao final.');
  for (const k of ['fase', 'frente', 'equipe']) if (q[k]) { if (!/^\d+$/.test(q[k])) throw bad(`Filtro "${k}" inválido.`); f[k] = Number(q[k]); }
  return f;
}
function where(ids, f, a = 'c') {
  if (!ids.length) return { s: '0', p: [] };
  let s = `${a}.obra_id IN (${ids.map(() => '?').join(',')}) AND ${a}.data>=? AND ${a}.data<=?`;
  const p = [...ids, f.from, f.to];
  if (f.fase) { s += ` AND ${a}.fase_id=?`; p.push(f.fase); }
  if (f.frente) { s += ` AND ${a}.frente_id=?`; p.push(f.frente); }
  if (f.equipe) { s += ` AND ${a}.equipe_id=?`; p.push(f.equipe); }
  return { s, p };
}
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
function mk(n, w, v, a, r, fat, k) {
  if (w < k) return { checkins: n, respondentes: w, suprimido: true };
  return {
    checkins: n, respondentes: w, verde: v, amarelo: a, vermelho: r,
    pctVerde: pct(v, n), pctAmarelo: pct(a, n), pctVermelho: pct(r, n), atencao: pct(a + r, n),
    fatores: (fat || []).filter((x) => x.n >= k).slice(0, 6).map((x) => ({ fator: x.fator, n: x.n, pct: pct(x.n, n) })),
  };
}
export function summary(ids, f) {
  const k = getK(); const { s, p } = where(ids, f);
  const r = get(`SELECT COUNT(*) n, COUNT(DISTINCT c.user_id) w, COALESCE(SUM(nivel='verde'),0) v, COALESCE(SUM(nivel='amarelo'),0) a, COALESCE(SUM(nivel='vermelho'),0) r FROM checkins c WHERE ${s}`, ...p);
  const fat = all(`SELECT x.fator, COUNT(*) n FROM checkins c JOIN checkin_fatores x ON x.checkin_id=c.id WHERE ${s} GROUP BY x.fator ORDER BY n DESC`, ...p);
  return mk(r.n, r.w, r.v, r.a, r.r, fat, k);
}
export function fatoresTodos(ids, f) {
  const k = getK(); const s0 = summary(ids, f);
  if (s0.suprimido) return { suprimido: true, lista: [] };
  const { s, p } = where(ids, f);
  const fat = all(`SELECT x.fator, COUNT(*) n FROM checkins c JOIN checkin_fatores x ON x.checkin_id=c.id WHERE ${s} GROUP BY x.fator ORDER BY n DESC`, ...p);
  return { suprimido: false, lista: fat.filter((x) => x.n >= k).map((x) => ({ fator: x.fator, n: x.n, pct: pct(x.n, s0.checkins) })) };
}
export function groupStats(ids, f, col) {
  if (!['fase_id', 'frente_id', 'equipe_id'].includes(col)) throw new Error('coluna inválida');
  const k = getK(); const { s, p } = where(ids, f);
  const rows = all(`SELECT c.${col} g, COUNT(*) n, COUNT(DISTINCT c.user_id) w, SUM(nivel='verde') v, SUM(nivel='amarelo') a, SUM(nivel='vermelho') r FROM checkins c WHERE ${s} GROUP BY c.${col}`, ...p);
  const fat = all(`SELECT c.${col} g, x.fator, COUNT(*) n FROM checkins c JOIN checkin_fatores x ON x.checkin_id=c.id WHERE ${s} GROUP BY c.${col}, x.fator ORDER BY n DESC`, ...p);
  const out = {};
  for (const r of rows) out[r.g] = mk(r.n, r.w, r.v, r.a, r.r, fat.filter((x) => x.g === r.g), k);
  return out;
}
export function weekly(ids, f) {
  const k = getK(); const { s, p } = where(ids, f);
  const rows = all(`SELECT date(c.data,'-6 days','weekday 1') sem, COUNT(*) n, COUNT(DISTINCT c.user_id) w, SUM(nivel='verde') v, SUM(nivel='amarelo') a, SUM(nivel='vermelho') r FROM checkins c WHERE ${s} GROUP BY sem ORDER BY sem`, ...p);
  return rows.map((r) => ({ semana: r.sem, ...(r.w < k ? { checkins: r.n, suprimido: true } : { checkins: r.n, verde: r.v, amarelo: r.a, vermelho: r.r, atencao: pct(r.a + r.r, r.n) }) }));
}
export function weeklyFatores(ids, f, fatores) {
  const k = getK(); const { s, p } = where(ids, f);
  const base = all(`SELECT date(c.data,'-6 days','weekday 1') sem, COUNT(*) n, COUNT(DISTINCT c.user_id) w FROM checkins c WHERE ${s} GROUP BY sem ORDER BY sem`, ...p);
  const fat = all(`SELECT date(c.data,'-6 days','weekday 1') sem, x.fator, COUNT(*) n FROM checkins c JOIN checkin_fatores x ON x.checkin_id=c.id WHERE ${s} GROUP BY sem, x.fator`, ...p);
  return base.map((b) => {
    const row = { semana: b.sem };
    for (const ft of fatores) { const c = fat.find((x) => x.sem === b.sem && x.fator === ft)?.n || 0; row[ft] = b.w < k || c < k ? null : pct(c, b.n); }
    return row;
  });
}
// Divergências de contexto (trabalhador informou que não está no local cadastrado)
export function divergencias(ids, f) {
  const k = getK(); const { s, p } = where(ids, f);
  const r = get(`SELECT COUNT(*) n, COUNT(DISTINCT c.user_id) w FROM checkins c WHERE ${s} AND c.divergente=1`, ...p);
  if (!r.n) return { total: 0, motivos: [] };
  if (r.w < k) return { total: r.n, suprimido: true, motivos: [] };
  const m = all(`SELECT COALESCE(c.motivo_divergencia,'Não informado') motivo, COUNT(*) n FROM checkins c WHERE ${s} AND c.divergente=1 GROUP BY motivo ORDER BY n DESC`, ...p);
  return { total: r.n, motivos: m };
}
export function totaisObras(ids) {
  if (!ids.length) return { obras: 0, trabalhadores: 0 };
  const q = ids.map(() => '?').join(',');
  const t = get(`SELECT COUNT(*) n FROM users u JOIN equipes e ON e.id=u.equipe_id JOIN frentes fr ON fr.id=e.frente_id JOIN fases f ON f.id=fr.fase_id WHERE u.role='trabalhador' AND u.ativo=1 AND f.obra_id IN (${q})`, ...ids);
  return { obras: ids.length, trabalhadores: t.n };
}
export function acoesStats(ids, f = {}) {
  if (!ids.length) return { pendente: 0, em_andamento: 0, concluida: 0, em_reavaliacao: 0, atrasadas: 0, total: 0 };
  const q = ids.map(() => '?').join(',');
  let s = `obra_id IN (${q})`; const p = [...ids];
  if (f.fase) { s += ' AND fase_id=?'; p.push(f.fase); }
  if (f.frente) { s += ' AND frente_id=?'; p.push(f.frente); }
  const rows = all(`SELECT status, COUNT(*) n FROM acoes WHERE ${s} GROUP BY status`, ...p);
  const o = { pendente: 0, em_andamento: 0, concluida: 0, em_reavaliacao: 0, total: 0 };
  for (const r of rows) { o[r.status] = r.n; o.total += r.n; }
  o.atrasadas = get(`SELECT COUNT(*) n FROM acoes WHERE ${s} AND status IN ('pendente','em_andamento') AND prazo IS NOT NULL AND prazo<?`, ...p, today()).n;
  return o;
}
// Eficácia: % de check-ins que citam o fator na fase, nas 4 semanas antes vs. depois da data de referência
export function eficacia(acao) {
  const k = getK();
  const ref = (acao.concluida_em || acao.atualizado_em || acao.criado_em).slice(0, 10);
  const ini = acao.criado_em.slice(0, 10);
  const medir = (from, to) => {
    const f = { from, to, fase: acao.fase_id || undefined, frente: acao.frente_id || undefined };
    const { s, p } = where([acao.obra_id], f);
    const b = get(`SELECT COUNT(*) n, COUNT(DISTINCT c.user_id) w FROM checkins c WHERE ${s}`, ...p);
    const x = get(`SELECT COUNT(*) n FROM checkins c JOIN checkin_fatores x ON x.checkin_id=c.id WHERE ${s} AND x.fator=?`, ...p, acao.fator);
    if (b.w < k) return { suprimido: true };
    return { checkins: b.n, citacoes: x.n, pct: pct(x.n, b.n) };
  };
  const antes = medir(addDays(ini, -28), addDays(ini, -1));
  const depois = medir(ref, addDays(ref, 28));
  const delta = antes.pct !== undefined && depois.pct !== undefined && depois.checkins ? Math.round((depois.pct - antes.pct) * 10) / 10 : null;
  return { fator: acao.fator, referencia: ref, inicio: ini, antes, depois, delta };
}
export { mondayOf };
