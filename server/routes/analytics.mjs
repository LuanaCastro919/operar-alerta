import { all, get } from '../lib/db.mjs';
import { bad } from '../lib/http.mjs';
import { addDays, today } from '../lib/util.mjs';
import * as A from '../lib/analytics.mjs';

export function escopoInfo(esc) {
  return { ids: esc.ids, single: esc.single, demo: !!esc.demo, obras: esc.ids.length ? all(`SELECT id,nome,demo,status FROM obras WHERE id IN (${esc.ids.map(() => '?').join(',')}) ORDER BY nome`, ...esc.ids) : [] };
}
function riscosStats(ids, f) {
  if (!ids.length) return { total: 0, porNivel: {} };
  let s = `obra_id IN (${ids.map(() => '?').join(',')}) AND status<>'encerrado'`; const p = [...ids];
  if (f.fase) { s += ' AND fase_id=?'; p.push(f.fase); } if (f.frente) { s += ' AND frente_id=?'; p.push(f.frente); }
  const rows = all(`SELECT nivel, COUNT(*) n FROM riscos WHERE ${s} GROUP BY nivel`, ...p);
  const porNivel = {}; let total = 0; for (const r of rows) { porNivel[r.nivel] = r.n; total += r.n; }
  return { total, porNivel };
}

export default function (r) {
  const V = { auth: true, cap: 'analytics.view' };

  r.get('/api/analytics/overview', V, (c) => {
    const esc = A.resolveObras(c.user, c.query.obra); const f = A.parseFilters(c.query);
    const ids = esc.ids;
    const resumo = A.summary(ids, f);
    const fases = ids.length ? all(`SELECT f.id,f.nome,f.obra_id,o.nome obra_nome FROM fases f JOIN obras o ON o.id=f.obra_id WHERE f.obra_id IN (${ids.map(() => '?').join(',')}) ORDER BY o.nome,f.ordem,f.id`, ...ids) : [];
    const frentes = ids.length ? all(`SELECT fr.id,fr.nome,fr.fase_id,f.nome fase_nome FROM frentes fr JOIN fases f ON f.id=fr.fase_id WHERE f.obra_id IN (${ids.map(() => '?').join(',')}) ORDER BY f.ordem,fr.id`, ...ids) : [];
    const gF = A.groupStats(ids, f, 'fase_id'); const gFr = A.groupStats(ids, f, 'frente_id');
    const fat = A.fatoresTodos(ids, f);
    const top = fat.lista.slice(0, 3).map((x) => x.fator);
    const acoes = A.acoesStats(ids, f); const riscos = riscosStats(ids, f);
    return {
      escopo: escopoInfo(esc), filtros: f, k: A.getK(),
      totais: A.totaisObras(ids), resumo, fatores: fat,
      porFase: fases.filter((x) => !f.fase || x.id === f.fase).map((x) => ({ id: x.id, nome: esc.single ? x.nome : `${x.obra_nome} — ${x.nome}`, ...(gF[x.id] || { checkins: 0, respondentes: 0, vazio: true }) })),
      porFrente: frentes.filter((x) => (!f.fase || x.fase_id === f.fase) && (!f.frente || x.id === f.frente)).map((x) => ({ id: x.id, nome: `${x.fase_nome} · ${x.nome}`, ...(gFr[x.id] || { checkins: 0, respondentes: 0, vazio: true }) })),
      semanal: A.weekly(ids, f), semanalFatores: { fatores: top, serie: top.length ? A.weeklyFatores(ids, f, top) : [] },
      acoes, riscos, divergencias: A.divergencias(ids, f),
      ciclo: { identificar: resumo.checkins, analisar: riscos.total, intervir: acoes.pendente + acoes.em_andamento, acompanhar: acoes.em_andamento + acoes.concluida, reavaliar: acoes.em_reavaliacao },
    };
  });

  // Mapa Psicossocial: OBRA → FASE → FRENTE → EQUIPE → INDICADORES (com comparação de períodos)
  r.get('/api/analytics/mapa', V, (c) => {
    if (!/^\d+$/.test(String(c.query.obra || ''))) throw bad('Selecione uma obra para abrir o Mapa Psicossocial.');
    const esc = A.resolveObras(c.user, c.query.obra); const ids = esc.ids; const f = A.parseFilters(c.query);
    let cmp = null;
    if (c.query.cmpFrom && c.query.cmpTo) { cmp = A.parseFilters({ from: c.query.cmpFrom, to: c.query.cmpTo }); }
    const obra = get('SELECT * FROM obras WHERE id=?', ids[0]);
    const fases = all('SELECT * FROM fases WHERE obra_id=? ORDER BY ordem,id', obra.id);
    const frentes = all('SELECT fr.* FROM frentes fr JOIN fases f ON f.id=fr.fase_id WHERE f.obra_id=? ORDER BY fr.id', obra.id);
    const equipes = all('SELECT e.id,e.nome,e.frente_id FROM equipes e JOIN frentes fr ON fr.id=e.frente_id JOIN fases f ON f.id=fr.fase_id WHERE f.obra_id=? ORDER BY e.id', obra.id);
    const G = (col, ff) => (ff ? A.groupStats(ids, ff, col) : {});
    const a = { fase: G('fase_id', f), frente: G('frente_id', f), equipe: G('equipe_id', f) };
    const b = { fase: G('fase_id', cmp), frente: G('frente_id', cmp), equipe: G('equipe_id', cmp) };
    const nd = (x) => x || { checkins: 0, respondentes: 0, vazio: true };
    const acoesPorFase = all('SELECT id,fase_id,frente_id,fator,medida,status,prazo FROM acoes WHERE obra_id=? ORDER BY id DESC', obra.id);
    const riscosPorFase = all("SELECT id,fase_id,frente_id,fator,nivel,status FROM riscos WHERE obra_id=? AND status<>'encerrado' ORDER BY pontuacao DESC", obra.id);
    return {
      obra, demo: !!obra.demo, k: A.getK(), filtros: f, comparacao: cmp,
      resumo: A.summary(ids, f), resumoComparacao: cmp ? A.summary(ids, cmp) : null,
      fases: fases.map((fs) => ({
        id: fs.id, nome: fs.nome, ordem: fs.ordem, stats: nd(a.fase[fs.id]), cmp: cmp ? nd(b.fase[fs.id]) : null,
        riscos: riscosPorFase.filter((x) => x.fase_id === fs.id), acoes: acoesPorFase.filter((x) => x.fase_id === fs.id),
        frentes: frentes.filter((x) => x.fase_id === fs.id).map((fr) => ({
          id: fr.id, nome: fr.nome, stats: nd(a.frente[fr.id]), cmp: cmp ? nd(b.frente[fr.id]) : null,
          riscos: riscosPorFase.filter((x) => x.frente_id === fr.id), acoes: acoesPorFase.filter((x) => x.frente_id === fr.id),
          equipes: equipes.filter((e) => e.frente_id === fr.id).map((e) => ({ id: e.id, nome: e.nome, stats: nd(a.equipe[e.id]), cmp: cmp ? nd(b.equipe[e.id]) : null })),
        })),
      })),
    };
  });

  // Painel do gestor
  r.get('/api/analytics/gestor', { auth: true, cap: 'manager.view' }, (c) => {
    const esc = A.resolveObras(c.user, c.query.demo === '0' ? 'all-real' : 'all-demo'); const ids = esc.ids; const f = A.parseFilters(c.query, 83);
    const t = today(); const f4 = { from: addDays(t, -27), to: t }; const p4 = { from: addDays(t, -55), to: addDays(t, -28) };
    const obras = ids.length ? all(`SELECT o.id,o.nome,o.status,o.endereco,u.nome responsavel FROM obras o LEFT JOIN users u ON u.id=o.responsavel_id WHERE o.id IN (${ids.map(() => '?').join(',')}) ORDER BY o.nome`, ...ids) : [];
    const linhas = obras.map((o) => {
      const res = A.summary([o.id], f); const at = A.summary([o.id], f4); const an = A.summary([o.id], p4);
      return { ...o, resumo: res, tendencia: { atual: at.atencao ?? null, anterior: an.atencao ?? null, delta: at.atencao != null && an.atencao != null ? Math.round((at.atencao - an.atencao) * 10) / 10 : null },
        acoes: A.acoesStats([o.id]), riscos: riscosStats([o.id], {}), semanal: A.weekly([o.id], f), totais: A.totaisObras([o.id]) };
    });
    // Tendência por fator (últimas 4 semanas × 4 semanas anteriores)
    const fa = A.fatoresTodos(ids, f4).lista; const fb = A.fatoresTodos(ids, p4).lista;
    const nomes = [...new Set([...fa, ...fb].map((x) => x.fator))];
    const tendFatores = nomes.map((n) => { const x = fa.find((y) => y.fator === n)?.pct ?? 0; const y = fb.find((z) => z.fator === n)?.pct ?? 0; return { fator: n, atual: x, anterior: y, delta: Math.round((x - y) * 10) / 10 }; }).sort((a, b) => b.atual - a.atual);
    const q = ids.length ? ids.map(() => '?').join(',') : 'NULL';
    const pend = all(`SELECT a.id,a.fator,a.medida,a.responsavel,a.prazo,a.status,o.nome obra FROM acoes a JOIN obras o ON o.id=a.obra_id WHERE a.obra_id IN (${q}) AND a.status IN ('pendente','em_andamento') ORDER BY (a.prazo IS NULL), a.prazo LIMIT 12`, ...ids)
      .map((x) => ({ ...x, atrasada: !!x.prazo && x.prazo < t }));
    const criadas = all(`SELECT date(criado_em,'-6 days','weekday 1') sem, COUNT(*) n FROM acoes WHERE obra_id IN (${q}) AND criado_em>=? GROUP BY sem`, ...ids, addDays(t, -83));
    const concl = all(`SELECT date(concluida_em,'-6 days','weekday 1') sem, COUNT(*) n FROM acoes WHERE obra_id IN (${q}) AND concluida_em IS NOT NULL AND concluida_em>=? GROUP BY sem`, ...ids, addDays(t, -83));
    const semanas = [...new Set([...criadas, ...concl].map((x) => x.sem))].sort();
    const evolucaoAcoes = semanas.map((s) => ({ semana: s, criadas: criadas.find((x) => x.sem === s)?.n || 0, concluidas: concl.find((x) => x.sem === s)?.n || 0 }));
    const ef = ids.length ? all(`SELECT * FROM acoes WHERE obra_id IN (${q}) AND status IN ('concluida','em_reavaliacao') ORDER BY atualizado_em DESC LIMIT 8`, ...ids).map((a) => ({ id: a.id, fator: a.fator, medida: a.medida, status: a.status, ...A.eficacia(a) })) : [];
    return { escopo: escopoInfo(esc), filtros: f, k: A.getK(), obras: linhas, tendFatores, pendencias: pend, evolucaoAcoes, eficacia: ef, acoes: A.acoesStats(ids) };
  });
}
