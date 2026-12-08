import { all, get } from '../lib/db.mjs';
import { bad } from '../lib/http.mjs';
import * as A from '../lib/analytics.mjs';
import { escopoInfo } from './analytics.mjs';
import { toCsv } from '../lib/csv.mjs';
import { buildPdf } from '../lib/pdf.mjs';
import { today, audit } from '../lib/util.mjs';

const TIPOS = {
  indicadores: 'Indicadores gerais', checkins: 'Check-ins por semana', fatores: 'Fatores identificados', fases: 'Indicadores por fase',
  evolucao: 'Evolução dos riscos (fatores por semana)', planos: 'Planos de ação', acompanhamento: 'Acompanhamento das medidas',
};
const ST = { pendente: 'Pendente', em_andamento: 'Em andamento', concluida: 'Concluída', em_reavaliacao: 'Em reavaliação' };
const nome = (n) => (n == null ? '—' : n);
const pc = (v) => (v == null ? 'oculto (<k)' : `${v}%`);

function dataset(tipo, esc, f, user) {
  const ids = esc.ids; const k = A.getK();
  const q = ids.length ? ids.map(() => '?').join(',') : 'NULL';
  const r = { titulo: TIPOS[tipo], resumo: [], colunas: [], linhas: [], barras: [] };
  const sum = A.summary(ids, f);
  const supr = 'Indicadores ocultados: menos de ' + k + ' respondentes no grupo (proteção do anonimato).';
  if (tipo === 'indicadores') {
    const t = A.totaisObras(ids); const fat = A.fatoresTodos(ids, f); const ac = A.acoesStats(ids);
    r.resumo = [['Obras', t.obras], ['Trabalhadores cadastrados', t.trabalhadores], ['Check-ins no período', sum.checkins], ['Respondentes distintos', sum.respondentes]];
    r.colunas = ['Indicador', 'Valor'];
    r.linhas = [['Obras no escopo', t.obras], ['Trabalhadores cadastrados', t.trabalhadores], ['Check-ins realizados', sum.checkins], ['Respondentes distintos', sum.respondentes],
      ['Verde (%)', sum.suprimido ? 'oculto' : sum.pctVerde], ['Amarelo (%)', sum.suprimido ? 'oculto' : sum.pctAmarelo], ['Vermelho (%)', sum.suprimido ? 'oculto' : sum.pctVermelho], ['Índice de atenção (amarelo+vermelho, %)', sum.suprimido ? 'oculto' : sum.atencao],
      ['Ações pendentes', ac.pendente], ['Ações em andamento', ac.em_andamento], ['Ações concluídas', ac.concluida], ['Ações em reavaliação', ac.em_reavaliacao], ['Ações atrasadas', ac.atrasadas],
      ...fat.lista.slice(0, 5).map((x, i) => [`Fator mais citado nº ${i + 1}: ${x.fator}`, `${x.n} (${x.pct}%)`])];
    if (!sum.suprimido) r.barras = [{ rotulo: 'Verde', valor: sum.pctVerde, max: 100, cor: [0.1, 0.65, 0.35], texto: `${sum.pctVerde}%` }, { rotulo: 'Amarelo', valor: sum.pctAmarelo, max: 100, cor: [0.95, 0.72, 0.1], texto: `${sum.pctAmarelo}%` }, { rotulo: 'Vermelho', valor: sum.pctVermelho, max: 100, cor: [0.85, 0.2, 0.2], texto: `${sum.pctVermelho}%` }];
    else r.nota = supr;
  } else if (tipo === 'checkins' || tipo === 'evolucao') {
    if (tipo === 'checkins') {
      r.colunas = ['Semana (início)', 'Check-ins', 'Verde', 'Amarelo', 'Vermelho', 'Índice de atenção (%)'];
      r.linhas = A.weekly(ids, f).map((w) => [w.semana, w.checkins, w.suprimido ? 'oculto' : w.verde, w.suprimido ? 'oculto' : w.amarelo, w.suprimido ? 'oculto' : w.vermelho, w.suprimido ? 'oculto' : w.atencao]);
    } else {
      const top = A.fatoresTodos(ids, f).lista.slice(0, 5).map((x) => x.fator);
      r.colunas = ['Semana (início)', ...top.map((t) => `${t} (%)`)];
      r.linhas = A.weeklyFatores(ids, f, top).map((w) => [w.semana, ...top.map((t) => (w[t] == null ? 'oculto' : w[t]))]);
    }
    r.resumo = [['Check-ins no período', sum.checkins], ['Respondentes', sum.respondentes], ['Semanas', r.linhas.length]];
    if (sum.suprimido) r.nota = supr;
  } else if (tipo === 'fatores') {
    const fat = A.fatoresTodos(ids, f);
    r.colunas = ['Fator', 'Citações', '% dos check-ins'];
    r.linhas = fat.lista.map((x) => [x.fator, x.n, x.pct]);
    r.resumo = [['Check-ins no período', sum.checkins], ['Fatores exibidos', fat.lista.length]];
    r.barras = fat.lista.slice(0, 8).map((x) => ({ rotulo: x.fator, valor: x.pct, max: Math.max(...fat.lista.map((y) => y.pct), 1), texto: `${x.pct}%` }));
    r.nota = fat.suprimido ? supr : `Fatores citados menos de ${k} vezes não são exibidos.`;
  } else if (tipo === 'fases') {
    const gF = A.groupStats(ids, f, 'fase_id');
    const fases = ids.length ? all(`SELECT f.id,f.nome,o.nome obra FROM fases f JOIN obras o ON o.id=f.obra_id WHERE f.obra_id IN (${q}) ORDER BY o.nome,f.ordem`, ...ids) : [];
    r.colunas = ['Obra', 'Fase', 'Check-ins', 'Verde (%)', 'Amarelo (%)', 'Vermelho (%)', 'Índice de atenção (%)', 'Principais fatores'];
    r.linhas = fases.map((fs) => { const g = gF[fs.id]; if (!g) return [fs.obra, fs.nome, 0, '—', '—', '—', '—', '—']; if (g.suprimido) return [fs.obra, fs.nome, g.checkins, 'oculto', 'oculto', 'oculto', 'oculto', 'oculto']; return [fs.obra, fs.nome, g.checkins, g.pctVerde, g.pctAmarelo, g.pctVermelho, g.atencao, g.fatores.slice(0, 3).map((x) => x.fator).join(', ')]; });
    r.resumo = [['Fases', fases.length], ['Check-ins', sum.checkins]];
    r.barras = r.linhas.filter((l) => typeof l[6] === 'number').map((l) => ({ rotulo: ids.length > 1 ? `${l[1]} (${String(l[0]).split(' ').filter((w) => w.length > 2).map((w) => w[0]).join('')})` : l[1], valor: l[6], max: 100, texto: `${l[6]}%` }));
  } else if (tipo === 'planos' || tipo === 'acompanhamento') {
    const rows = ids.length ? all(`SELECT a.*, o.nome obra, f.nome fase, fr.nome frente FROM acoes a JOIN obras o ON o.id=a.obra_id LEFT JOIN fases f ON f.id=a.fase_id LEFT JOIN frentes fr ON fr.id=a.frente_id WHERE a.obra_id IN (${q}) ORDER BY a.status, a.prazo`, ...ids) : [];
    const niv = { 1: 'N1 Organização do trabalho', 2: 'N2 Informação e canteiro', 3: 'N3 Suporte e liderança' };
    if (tipo === 'planos') {
      r.colunas = ['Obra', 'Fase', 'Fator', 'Medida preventiva', 'Nível de controle', 'Responsável', 'Prazo', 'Indicador de eficácia', 'Verificação', 'Status'];
      r.linhas = rows.map((a) => [a.obra, nome(a.fase), a.fator, a.medida, niv[a.nivel_controle], a.responsavel, a.prazo, a.indicador, a.verificacao, ST[a.status]]);
    } else {
      r.colunas = ['Obra', 'Fase', 'Fator', 'Status', 'Prazo', 'Atrasada', 'Fator nos check-ins: 4 sem. antes (%)', 'Fator nos check-ins: 4 sem. depois (%)', 'Variação (p.p.)'];
      r.linhas = rows.map((a) => { const e = A.eficacia(a); return [a.obra, nome(a.fase), a.fator, ST[a.status], a.prazo, ['pendente', 'em_andamento'].includes(a.status) && a.prazo < today() ? 'Sim' : 'Não', e.antes.suprimido ? 'oculto' : e.antes.pct, e.depois.suprimido || !e.depois.checkins ? 'sem dados' : e.depois.pct, e.delta ?? '—']; });
      r.nota = 'A variação compara a frequência de citação do fator antes e depois da ação; é um indicador de apoio e não prova relação de causa e efeito.';
    }
    const c = (s) => rows.filter((a) => a.status === s).length;
    r.resumo = [['Ações', rows.length], ['Pendentes', c('pendente')], ['Em andamento', c('em_andamento')], ['Concluídas', c('concluida')]];
  }
  return r;
}

export default function (r) {
  r.get('/api/reports/tipos', { auth: true, cap: 'reports.view' }, () => TIPOS);
  r.get('/api/reports/:tipo', { auth: true, cap: 'reports.view' }, (c) => {
    const tipo = c.params.tipo; if (!TIPOS[tipo]) throw bad('Tipo de relatório desconhecido.');
    const esc = A.resolveObras(c.user, c.query.obra); const f = A.parseFilters(c.query);
    const fmt = c.query.formato || 'json'; if (!['json', 'csv', 'pdf'].includes(fmt)) throw bad('Formato inválido.');
    const d = dataset(tipo, esc, f, c.user); const info = escopoInfo(esc);
    const demo = esc.demo ? 'DADOS DEMONSTRATIVOS — NÃO REPRESENTAM UMA OBRA REAL.' : null;
    const escopoTxt = info.obras.map((o) => o.nome).join(', ') || 'Sem obras no escopo';
    const base = `operar-alerta_${tipo}_${today()}`;
    audit(c.user, 'relatorio', 'reports', null, `${tipo}.${fmt}`, c.ip);
    if (fmt === 'csv') return { __raw: { type: 'text/csv; charset=utf-8', filename: `${base}.csv`, body: Buffer.from(toCsv(d.colunas, d.linhas), 'utf8') } };
    if (fmt === 'pdf') {
      const secoes = [];
      if (d.resumo.length) secoes.push({ titulo: 'Resumo', kpis: d.resumo.slice(0, 4).map(([a, b]) => [a, String(b)]) });
      if (d.nota) secoes.push({ titulo: 'Observação', paragrafos: [d.nota] });
      if (d.barras.length) secoes.push({ titulo: 'Visão geral', barras: d.barras });
      secoes.push({ titulo: 'Dados', tabela: { colunas: d.colunas, linhas: d.linhas.map((l) => l.map((v) => (v == null ? '' : v))) } });
      secoes.push({ titulo: 'Como interpretar', paragrafos: ['Os indicadores são coletivos e anonimizados e apoiam a identificação de condições de trabalho que merecem atenção. Não constituem diagnóstico, não avaliam a saúde de nenhum trabalhador e não devem ser usados para punição, seleção ou exclusão de pessoas. A avaliação técnica cabe ao profissional de SST.'] });
      const buf = buildPdf({ titulo: d.titulo, subtitulo: `Obras: ${escopoTxt}  |  Período: ${f.from} a ${f.to}  |  Gerado em ${today()} por ${c.user.nome}`, aviso: demo, secoes });
      return { __raw: { type: 'application/pdf', filename: `${base}.pdf`, body: buf } };
    }
    return { ...d, filtros: f, escopo: info, demo: !!esc.demo, k: A.getK() };
  });
}
