import { useEffect, useMemo, useState } from 'react';
import { Link, navigate } from '../lib/router';
import { Icon } from '../lib/icons';
import { api, qs, fmtDate, fmtShort, addDays, STATUS_LABEL, heatClass } from '../lib/api';
import { Async, Card, Kpi, Badge, Empty, PageTitle, DemoBanner, Suppressed, nivelTone, useAsync, Loading } from '../lib/ui';
import { Donut, HBars, LineChart, Stack, BarPairs, Delta, COLORS, SERIES } from '../lib/charts';
import { FilterBar, useObras, useArvore, defaultPeriod } from '../components/Filters';
import { useAuth, useMeta } from '../lib/auth';

export const STitle = ({ t, sub }: { t: string; sub?: string }) => <PageTitle title={t} sub={sub} />;
const pctTxt = (v: any) => (v == null ? '—' : `${v}%`);

function Ciclo({ c }: { c: any }) {
  const st: [string, string, number][] = [['IDENTIFICAR', 'check-ins no período', c.identificar], ['ANALISAR', 'riscos abertos na matriz', c.analisar], ['INTERVIR', 'ações pendentes/em andamento', c.intervir], ['ACOMPANHAR', 'ações em andamento ou concluídas', c.acompanhar], ['REAVALIAR', 'ações em reavaliação', c.reavaliar]];
  return <div className="cycle" aria-label="Ciclo de gestão preventiva">{st.map(([a, b, n], i) => <div className="step live" key={a}><span className="n">{n}</span><b>{i + 1}. {a}</b><span>{b}</span></div>)}</div>;
}

export function Dashboard() {
  const { can } = useAuth(); const obras = useObras();
  const [f, setF] = useState<any>({ obra: '', ...defaultPeriod(8), fase: '', frente: '' });
  const arv = useArvore(f.obra);
  const q = useAsync(() => api.get(`/api/analytics/overview${qs({ obra: f.obra, from: f.from, to: f.to, fase: f.fase, frente: f.frente })}`), [f.obra, f.from, f.to, f.fase, f.frente]);
  return (
    <>
      <PageTitle title="Dashboard de SST" sub="Indicadores coletivos e anonimizados, calculados a partir do banco de dados." actions={can('reports.view') && <Link to="/app/relatorios" className="btn ghost"><Icon n="file" /> Relatórios</Link>} />
      <FilterBar f={f} setF={setF} obras={obras.data} arvore={arv.data} />
      <Async q={q}>{(d: any) => {
        const r = d.resumo; const sup = r.suprimido;
        return (
          <>
            <DemoBanner show={d.escopo.demo} />
            <Card title="Ciclo preventivo" className="mt"><Ciclo c={d.ciclo} /></Card>
            <div className="grid g4 mt">
              <Kpi v={d.totais.obras} l="Obras no escopo" /><Kpi v={d.totais.trabalhadores} l="Trabalhadores cadastrados" />
              <Kpi v={r.checkins} l={`Check-ins realizados (${r.respondentes} respondentes)`} tone="green" />
              <Kpi v={sup ? '—' : pctTxt(r.atencao)} l="Índice de atenção (amarelo + vermelho)" tone="amber" />
              <Kpi v={d.acoes.pendente + d.acoes.em_andamento} l="Ações pendentes / em andamento" tone="amber" /><Kpi v={d.acoes.concluida} l="Ações concluídas" tone="green" />
              <Kpi v={d.acoes.atrasadas} l="Ações atrasadas" tone="red" /><Kpi v={d.riscos.total} l="Riscos abertos na matriz" />
            </div>
            {sup ? <div className="alert info mt"><Suppressed k={d.k} /> <span style={{ marginLeft: 8 }}>Os indicadores deste filtro foram ocultados para proteger o anonimato. Amplie o período ou remova filtros de fase/frente.</span></div> : (
              <>
                <div className="grid g2 mt">
                  <Card title="Distribuição Verde / Amarelo / Vermelho"><Donut center={[`${r.atencao}%`, 'atenção']} data={[{ label: 'Verde', value: r.verde, color: COLORS.verde }, { label: 'Amarelo', value: r.amarelo, color: COLORS.amarelo }, { label: 'Vermelho', value: r.vermelho, color: COLORS.vermelho }]} /></Card>
                  <Card title="Fatores mais identificados">{d.fatores.lista.length ? <HBars rows={d.fatores.lista.slice(0, 8).map((x: any) => ({ label: x.fator, value: x.pct }))} /> : <Empty title="Sem fatores no período" />}<p className="small muted mb0">% dos check-ins que citam o fator. Fatores com menos de {d.k} citações não são exibidos.</p></Card>
                </div>
                <div className="grid g2 mt">
                  <Card title="Indicadores por fase">{d.porFase.map((x: any) => <div key={x.id} style={{ marginBottom: 12 }}><div className="row between small"><b>{x.nome}</b>{x.suprimido ? <Suppressed k={d.k} /> : x.vazio ? <span className="muted">sem registros</span> : <span>atenção <b>{x.atencao}%</b></span>}</div>{!x.suprimido && !x.vazio && <><Stack verde={x.pctVerde} amarelo={x.pctAmarelo} vermelho={x.pctVermelho} /><div className="muted small">{x.fatores.slice(0, 2).map((y: any) => y.fator).join(' · ')}</div></>}</div>)}<div className="legend"><span><i style={{ background: COLORS.verde }} />Verde</span><span><i style={{ background: COLORS.amarelo }} />Amarelo</span><span><i style={{ background: COLORS.vermelho }} />Vermelho</span></div></Card>
                  <Card title="Indicadores por frente (índice de atenção)">{d.porFrente.length ? <HBars max={100} rows={d.porFrente.filter((x: any) => !x.suprimido && !x.vazio).map((x: any) => ({ label: x.nome, value: x.atencao }))} /> : <Empty title="Sem frentes" />}{d.porFrente.some((x: any) => x.suprimido) && <Suppressed k={d.k} />}</Card>
                </div>
                <Card title="Evolução semanal" className="mt">
                  <div className="grid g2">
                    <div><b className="small">Índice de atenção (%)</b><LineChart area labels={d.semanal.map((s: any) => s.semana)} series={[{ name: 'Atenção', color: COLORS.blue, values: d.semanal.map((s: any) => s.atencao ?? null) }, { name: 'Vermelho', color: COLORS.vermelho, values: d.semanal.map((s: any) => (s.checkins && s.vermelho != null ? Math.round((s.vermelho / s.checkins) * 1000) / 10 : null)) }]} /></div>
                    <div><b className="small">Principais fatores por semana (% dos check-ins)</b><LineChart labels={d.semanalFatores.serie.map((s: any) => s.semana)} series={d.semanalFatores.fatores.map((n: string, i: number) => ({ name: n, color: SERIES[i], values: d.semanalFatores.serie.map((s: any) => s[n]) }))} /></div>
                  </div>
                </Card>
              </>
            )}
            <div className="grid g3 mt">
              <Card title="Plano de ação"><HBars unit="" rows={[['Pendente', d.acoes.pendente], ['Em andamento', d.acoes.em_andamento], ['Concluída', d.acoes.concluida], ['Em reavaliação', d.acoes.em_reavaliacao]].map(([l, v]: any) => ({ label: l, value: v }))} max={Math.max(1, d.acoes.total)} /></Card>
              <Card title="Riscos por nível (matriz)">{d.riscos.total ? <div className="row">{['Baixo', 'Moderado', 'Alto', 'Crítico'].map((n) => <span key={n} className={`badge lv-${n}`} style={{ fontSize: '.9rem', padding: '6px 12px' }}>{n}: {d.riscos.porNivel[n] || 0}</span>)}</div> : <Empty title="Nenhum risco aberto" />}</Card>
              <Card title="Divergências de contexto">{d.divergencias.total === 0 ? <span className="muted">Nenhuma divergência no período.</span> : d.divergencias.suprimido ? <Suppressed k={d.k} /> : <HBars unit="" rows={d.divergencias.motivos.map((m: any) => ({ label: m.motivo, value: m.n }))} />}<p className="small muted mb0 mt">Trabalhadores que informaram não estar no local cadastrado.</p></Card>
            </div>
          </>
        );
      }}</Async>
    </>
  );
}

// ---------------- Mapa Psicossocial
function Building({ fases, sel, onSel }: any) {
  const n = fases.length; const h = 300 / Math.max(n, 1);
  return (
    <svg viewBox="0 0 320 360" style={{ width: '100%', maxWidth: 340 }} role="img" aria-label="Representação do canteiro por fases">
      <rect x="0" y="330" width="320" height="30" fill="#c9d6e6" rx="4" />
      {fases.map((fs: any, i: number) => {
        const y = 330 - (i + 1) * h; const cls = heatClass(fs.stats.atencao, fs.stats.suprimido, fs.stats.vazio);
        const fill = { 'heat-ok': '#bfe9d3', 'heat-mid': '#ffe9a6', 'heat-hi': '#ffc995', 'heat-crit': '#f5a9a9', 'heat-none': '#e3e9f1' }[cls];
        return (
          <g key={fs.id} style={{ cursor: 'pointer' }} tabIndex={0} role="button" aria-label={`${fs.nome}`} onClick={() => onSel(fs.id)} onKeyDown={(e) => e.key === 'Enter' && onSel(fs.id)}>
            <rect x="30" y={y + 2} width="210" height={h - 4} rx="6" fill={fill} stroke={sel === fs.id ? '#071a33' : '#fff'} strokeWidth={sel === fs.id ? 3 : 1.5} />
            {[0, 1, 2, 3, 4].map((k) => <rect key={k} x={130 + k * 20} y={y + h / 2 - 9} width="12" height="18" rx="2" fill="#071a33" opacity=".12" />)}
            <text x="44" y={y + h / 2 + 5} fontSize="14" fontWeight="700" fill="#071a33">{fs.nome}</text>
            <text x="250" y={y + h / 2 + 5} fontSize="13" fontWeight="800" fill="#071a33" textAnchor="start">{fs.stats.suprimido || fs.stats.vazio ? '—' : `${fs.stats.atencao}%`}</text>
          </g>
        );
      })}
      <path d="M20 22h230l-10 12H30z" fill="#f5b700" /><path d="M305 330V30M305 30h-70M305 52l-40-6" stroke="#12b5d6" strokeWidth="3" fill="none" />
    </svg>
  );
}
function NodeBlock({ stats, cmp, k }: any) {
  if (stats.suprimido) return <Suppressed k={k} />; if (stats.vazio) return <span className="muted small">Sem registros no período.</span>;
  const dl = cmp && !cmp.suprimido && !cmp.vazio ? Math.round((stats.atencao - cmp.atencao) * 10) / 10 : null;
  return <div><div className="row between small"><span>Atenção <b>{stats.atencao}%</b>{cmp && <> · <Delta v={dl} /></>}</span><span className="muted">{stats.checkins} check-ins</span></div><Stack verde={stats.pctVerde} amarelo={stats.pctAmarelo} vermelho={stats.pctVermelho} /><div className="muted small mt">{stats.fatores.slice(0, 3).map((x: any) => x.fator).join(' · ') || '—'}</div></div>;
}
export function Mapa() {
  const obras = useObras(); const meta = useMeta();
  const [f, setF] = useState<any>({ obra: '', ...defaultPeriod(8) }); const [cmpOn, setCmpOn] = useState(true); const [sel, setSel] = useState<{ fase?: number; frente?: number; equipe?: number }>({});
  useEffect(() => { if (!f.obra && obras.data?.length) setF((x: any) => ({ ...x, obra: String(obras.data[0].id) })); }, [obras.data]);
  const days = Math.round((Date.parse(f.to) - Date.parse(f.from)) / 86400000) + 1; const cmp = { from: addDays(f.from, -days), to: addDays(f.from, -1) };
  const q = useAsync(() => (f.obra ? api.get(`/api/analytics/mapa${qs({ obra: f.obra, from: f.from, to: f.to, ...(cmpOn ? { cmpFrom: cmp.from, cmpTo: cmp.to } : {}) })}`) : Promise.resolve(null)), [f.obra, f.from, f.to, cmpOn]);
  useEffect(() => setSel({}), [f.obra]);
  const det = useAsync(() => (f.obra ? api.get(`/api/analytics/overview${qs({ obra: f.obra, from: f.from, to: f.to, fase: sel.fase, frente: sel.frente, equipe: sel.equipe })}`) : Promise.resolve(null)), [f.obra, f.from, f.to, sel.fase, sel.frente, sel.equipe]);
  const detCmp = useAsync(() => (f.obra && cmpOn ? api.get(`/api/analytics/overview${qs({ obra: f.obra, from: cmp.from, to: cmp.to, fase: sel.fase, frente: sel.frente, equipe: sel.equipe })}`) : Promise.resolve(null)), [f.obra, f.from, f.to, sel.fase, sel.frente, sel.equipe, cmpOn]);
  return (
    <>
      <PageTitle title="Mapa Psicossocial do Canteiro" sub="OBRA → FASE → FRENTE → EQUIPE → INDICADORES. Indicadores coletivos; grupos pequenos são ocultados." />
      <FilterBar f={f} setF={(x: any) => setF(x)} obras={obras.data} showFase={false} requireObra />
      <label className="row small no-print" style={{ marginBottom: 14 }}><input type="checkbox" checked={cmpOn} onChange={(e) => setCmpOn(e.target.checked)} /> Comparar com o período anterior ({fmtDate(cmp.from)} a {fmtDate(cmp.to)})</label>
      <Async q={q}>{(m: any) => {
        if (!m) return <Loading />;
        const fase = m.fases.find((x: any) => x.id === sel.fase); const frente = fase?.frentes.find((x: any) => x.id === sel.frente); const equipe = frente?.equipes.find((x: any) => x.id === sel.equipe);
        const node = equipe || frente || fase; const nodeLabel = equipe ? 'Equipe' : frente ? 'Frente' : fase ? 'Fase' : 'Obra';
        const rel = (arr: any[]) => (arr || []).filter((x: any) => !frente || !x.frente_id || x.frente_id === frente.id); const riscos = rel(fase?.riscos); const acoes = rel(fase?.acoes);
        const d = det.data; const dc = detCmp.data;
        const fatCmp = (n: string) => dc?.fatores?.lista?.find((x: any) => x.fator === n)?.pct ?? 0;
        return (
          <>
            <DemoBanner show={m.demo} />
            <div className="crumbs" aria-label="Navegação do mapa"><button onClick={() => setSel({})}>{m.obra.nome}</button>{fase && <>›<button onClick={() => setSel({ fase: fase.id })}>{fase.nome}</button></>}{frente && <>›<button onClick={() => setSel({ fase: fase.id, frente: frente.id })}>{frente.nome}</button></>}{equipe && <>›<b>{equipe.nome}</b></>}<span>› <b>Indicadores</b></span></div>
            <div className="grid g-aside">
              <Card title="Fases do canteiro">
                <div className="phase-flow" style={{ gridTemplateColumns: `repeat(${m.fases.length || 1}, minmax(0,1fr))` }}>{m.fases.map((fs: any) => <button key={fs.id} className={`phase ${heatClass(fs.stats.atencao, fs.stats.suprimido, fs.stats.vazio)} ${sel.fase === fs.id ? 'sel' : ''}`} onClick={() => setSel({ fase: fs.id })} aria-pressed={sel.fase === fs.id}><b>{fs.nome}</b><span className="ix">{fs.stats.suprimido || fs.stats.vazio ? '—' : `${fs.stats.atencao}%`}</span><small>{fs.stats.suprimido ? 'oculto' : fs.stats.fatores?.[0]?.fator || 'sem dados'}</small></button>)}</div>
                <div className="legend mt"><span><i style={{ background: '#bfe9d3' }} />&lt; 30% atenção</span><span><i style={{ background: '#ffe9a6' }} />30–42%</span><span><i style={{ background: '#ffc995' }} />42–52%</span><span><i style={{ background: '#f5a9a9' }} />≥ 52%</span><span><i style={{ background: '#e3e9f1' }} />sem dados / oculto</span></div>
              </Card>
              <Card title="Visão do canteiro"><div className="center"><Building fases={[...m.fases]} sel={sel.fase} onSel={(id: number) => setSel({ fase: id })} /></div></Card>
            </div>
            {fase && (
              <div className="grid g2 mt">
                <Card title={frente ? `Equipes — ${frente.nome}` : `Frentes — ${fase.nome}`}>
                  <div className="grid" style={{ gap: 10 }}>
                    {!frente && fase.frentes.map((fr: any) => <div key={fr.id} className="team" style={{ alignItems: 'stretch', flexDirection: 'column' }}><div className="row between"><b>{fr.nome}</b><button className="btn sm ghost" onClick={() => setSel({ fase: fase.id, frente: fr.id })}>Abrir <Icon n="arrow" /></button></div><NodeBlock stats={fr.stats} cmp={cmpOn ? fr.cmp : null} k={m.k} /></div>)}
                    {frente && frente.equipes.map((eq: any) => <div key={eq.id} className="team" style={{ alignItems: 'stretch', flexDirection: 'column', borderColor: sel.equipe === eq.id ? 'var(--navy-900)' : undefined }}><div className="row between"><b>{eq.nome}</b><button className="btn sm ghost" onClick={() => setSel({ ...sel, equipe: eq.id })}>Indicadores</button></div><NodeBlock stats={eq.stats} cmp={cmpOn ? eq.cmp : null} k={m.k} /></div>)}
                  </div>
                </Card>
                <Card title={`Indicadores — ${nodeLabel}: ${equipe?.nome || frente?.nome || fase.nome}`}>
                  {det.loading && !d ? <Loading /> : d?.resumo?.suprimido ? <Suppressed k={d.k} /> : d ? (
                    <>
                      <div className="grid g2"><Kpi v={`${d.resumo.atencao}%`} l="Índice de atenção" tone="amber" /><Kpi v={d.resumo.checkins} l={`Check-ins (${d.resumo.respondentes} respondentes)`} /></div>
                      <div className="mt"><Donut size={140} data={[{ label: 'Verde', value: d.resumo.verde, color: COLORS.verde }, { label: 'Amarelo', value: d.resumo.amarelo, color: COLORS.amarelo }, { label: 'Vermelho', value: d.resumo.vermelho, color: COLORS.vermelho }]} /></div>
                    </>
                  ) : null}
                </Card>
              </div>
            )}
            {fase && d && !d.resumo.suprimido && (
              <>
                <div className="grid g2 mt">
                  <Card title="Fatores identificados">
                    {d.fatores.lista.length ? <div className="tablewrap"><table><thead><tr><th>Fator</th><th className="num">Neste período</th>{cmpOn && <><th className="num">Anterior</th><th className="num">Variação</th></>}</tr></thead><tbody>{d.fatores.lista.slice(0, 8).map((x: any) => <tr key={x.fator}><td>{x.fator}</td><td className="num">{x.pct}%</td>{cmpOn && <><td className="num">{dc?.resumo?.suprimido ? '—' : `${fatCmp(x.fator)}%`}</td><td className="num"><Delta v={dc && !dc.resumo.suprimido ? Math.round((x.pct - fatCmp(x.fator)) * 10) / 10 : null} /></td></>}</tr>)}</tbody></table></div> : <Empty title="Sem fatores" />}
                  </Card>
                  <Card title="Evolução semanal"><LineChart area labels={d.semanal.map((s: any) => s.semana)} series={[{ name: 'Índice de atenção', color: COLORS.blue, values: d.semanal.map((s: any) => s.atencao ?? null) }]} height={200} /><LineChart labels={d.semanalFatores.serie.map((s: any) => s.semana)} series={d.semanalFatores.fatores.map((n: string, i: number) => ({ name: n, color: SERIES[i + 1], values: d.semanalFatores.serie.map((s: any) => s[n]) }))} height={200} /></Card>
                </div>
              </>
            )}
            {fase && (
              <Card title="Ações preventivas e riscos relacionados" className="mt" actions={<button className="btn sm amber" onClick={() => navigate(`/app/plano${qs({ novo: 1, obra: m.obra.id, fase: fase.id, frente: frente?.id, fator: d?.fatores?.lista?.[0]?.fator })}`)}><Icon n="plus" /> Registrar ação para {nodeLabel === 'Obra' ? 'fase' : nodeLabel.toLowerCase()}</button>}>
                <div className="grid g2">
                  <div><b className="small">Matriz de riscos</b>{riscos.length ? riscos.map((r: any) => <div key={r.id} className="team mt"><span>{r.fator}</span><Badge tone={nivelTone(r.nivel)}>{r.nivel}</Badge></div>) : <p className="muted small">Nenhum risco aberto vinculado.</p>}</div>
                  <div><b className="small">Plano de ação</b>{acoes.length ? acoes.slice(0, 6).map((a: any) => <div key={a.id} className="team mt"><span>{a.fator}: {a.medida.slice(0, 70)}{a.medida.length > 70 ? '…' : ''}</span><Badge tone={a.status === 'concluida' ? 'ok' : a.status === 'em_reavaliacao' ? 'cyan' : 'warn'}>{STATUS_LABEL[a.status]}</Badge></div>) : <p className="muted small">Nenhuma ação vinculada.</p>}</div>
                </div>
              </Card>
            )}
            {!fase && <div className="alert info mt">Selecione uma fase (nos cartões ou no desenho do canteiro) para ver frentes, equipes, fatores e evolução.</div>}
          </>
        );
      }}</Async>
    </>
  );
}

// ---------------- Gestor
export function Gestor() {
  const [demo, setDemo] = useState('1'); const [per, setPer] = useState(defaultPeriod(12));
  const q = useAsync(() => api.get(`/api/analytics/gestor${qs({ demo, from: per.from, to: per.to })}`), [demo, per.from, per.to]);
  return (
    <>
      <PageTitle title="Painel do gestor" sub="Situação das obras, comparação, tendências, pendências e evolução das medidas." actions={<div className="row"><button className={`chip ${demo === '1' ? 'on' : ''}`} onClick={() => setDemo('1')}>Obras demonstrativas</button><button className={`chip ${demo === '0' ? 'on' : ''}`} onClick={() => setDemo('0')}>Obras reais</button></div>} />
      <div className="row no-print" style={{ marginBottom: 14 }}>{[4, 8, 12].map((w) => <button key={w} className="chip" onClick={() => setPer(defaultPeriod(w))}>{w} semanas</button>)}<span className="muted small">{fmtDate(per.from)} a {fmtDate(per.to)}</span></div>
      <Async q={q}>{(d: any) => {
        if (!d.obras.length) return <Empty icon="building" title="Nenhuma obra neste grupo">Cadastre obras em "Minha Obra".</Empty>;
        const semanas = [...new Set(d.obras.flatMap((o: any) => o.semanal.map((s: any) => s.semana)))].sort() as string[];
        return (
          <>
            <DemoBanner show={d.escopo.demo} />
            <div className="grid g4"><Kpi v={d.obras.length} l="Obras" /><Kpi v={d.acoes.pendente + d.acoes.em_andamento} l="Ações em aberto" tone="amber" /><Kpi v={d.acoes.atrasadas} l="Ações atrasadas" tone="red" /><Kpi v={d.acoes.concluida} l="Ações concluídas" tone="green" /></div>
            <Card title="Situação e comparação entre obras" className="mt">
              <div className="tablewrap"><table><thead><tr><th>Obra</th><th className="num">Check-ins</th><th className="num">Atenção</th><th>Tendência (4 sem. vs. 4 anteriores)</th><th className="num">Riscos altos/críticos</th><th className="num">Ações abertas</th><th className="num">Atrasadas</th></tr></thead>
                <tbody>{d.obras.map((o: any) => <tr key={o.id}><td><b>{o.nome}</b><div className="muted small">{o.totais.trabalhadores} trabalhadores</div></td><td className="num">{o.resumo.checkins}</td><td className="num">{o.resumo.suprimido ? <Suppressed k={d.k} /> : `${o.resumo.atencao}%`}</td><td><Delta v={o.tendencia.delta} /> <span className="muted small">({o.tendencia.anterior ?? '—'}% → {o.tendencia.atual ?? '—'}%)</span></td><td className="num">{(o.riscos.porNivel.Alto || 0) + (o.riscos.porNivel['Crítico'] || 0)}</td><td className="num">{o.acoes.pendente + o.acoes.em_andamento}</td><td className="num">{o.acoes.atrasadas}</td></tr>)}</tbody></table></div>
            </Card>
            <div className="grid g2 mt">
              <Card title="Indicador histórico: índice de atenção por obra"><LineChart labels={semanas} series={d.obras.map((o: any, i: number) => ({ name: o.nome, color: SERIES[i % SERIES.length], values: semanas.map((s) => o.semanal.find((x: any) => x.semana === s)?.atencao ?? null) }))} /></Card>
              <Card title="Principais fatores e tendências"><div className="tablewrap"><table><thead><tr><th>Fator</th><th className="num">Últ. 4 sem.</th><th className="num">4 sem. anteriores</th><th>Variação</th></tr></thead><tbody>{d.tendFatores.slice(0, 8).map((x: any) => <tr key={x.fator}><td>{x.fator}</td><td className="num">{x.atual}%</td><td className="num">{x.anterior}%</td><td><Delta v={x.delta} /></td></tr>)}</tbody></table></div></Card>
            </div>
            <div className="grid g2 mt">
              <Card title="Evolução das medidas preventivas (ações criadas e concluídas por semana)">{d.evolucaoAcoes.length ? <BarPairs labels={d.evolucaoAcoes.map((x: any) => x.semana)} a={d.evolucaoAcoes.map((x: any) => x.criadas)} b={d.evolucaoAcoes.map((x: any) => x.concluidas)} aName="Criadas" bName="Concluídas" /> : <Empty title="Sem ações no período" />}</Card>
              <Card title="Pendências" actions={<Link to="/app/plano" className="btn sm ghost">Abrir plano</Link>}>{d.pendencias.length ? d.pendencias.map((p: any) => <div key={p.id} className="team mt"><div><b>{p.fator}</b> <span className="muted small">· {p.obra}</span><div className="small">{p.medida.slice(0, 90)}{p.medida.length > 90 ? '…' : ''}</div><div className="muted small">{p.responsavel} · prazo {fmtDate(p.prazo)}</div></div><div>{p.atrasada ? <Badge tone="bad">Atrasada</Badge> : <Badge tone="warn">{STATUS_LABEL[p.status]}</Badge>}</div></div>) : <Empty title="Sem pendências" />}</Card>
            </div>
            <Card title="Reavaliação: o fator diminuiu depois da ação?" className="mt">
              <div className="tablewrap"><table><thead><tr><th>Ação</th><th>Status</th><th className="num">Antes (4 sem.)</th><th className="num">Depois (4 sem.)</th><th>Variação</th></tr></thead><tbody>{d.eficacia.map((e: any) => <tr key={e.id}><td><b>{e.fator}</b><div className="small muted">{e.medida.slice(0, 80)}</div></td><td>{STATUS_LABEL[e.status]}</td><td className="num">{e.antes.suprimido ? 'oculto' : `${e.antes.pct}%`}</td><td className="num">{e.depois.suprimido ? 'oculto' : e.depois.checkins ? `${e.depois.pct}%` : 'sem dados'}</td><td><Delta v={e.delta} /></td></tr>)}</tbody></table></div>
              <p className="small muted mb0 mt">Compara a frequência de citação do fator na fase antes e depois da ação. Apoia a decisão, mas não prova relação de causa e efeito.</p>
            </Card>
          </>
        );
      }}</Async>
    </>
  );
}

// ---------------- Relatórios
const REL = [['indicadores', 'Indicadores gerais', 'chart'], ['checkins', 'Check-ins', 'checkin'], ['fatores', 'Fatores identificados', 'target'], ['fases', 'Indicadores por fase', 'map'], ['evolucao', 'Evolução dos riscos', 'trend'], ['planos', 'Planos de ação', 'list'], ['acompanhamento', 'Acompanhamento das medidas', 'timeline']];
export function Relatorios() {
  const obras = useObras(); const [tipo, setTipo] = useState('indicadores'); const [f, setF] = useState<any>({ obra: '', ...defaultPeriod(8) });
  const q = useAsync(() => api.get(`/api/reports/${tipo}${qs({ obra: f.obra, from: f.from, to: f.to })}`), [tipo, f.obra, f.from, f.to]);
  const link = (fmt: string) => `/api/reports/${tipo}${qs({ obra: f.obra, from: f.from, to: f.to, formato: fmt })}`;
  return (
    <>
      <PageTitle title="Relatórios" sub="Dados reais do banco, com exportação em PDF e CSV." actions={<><a className="btn" href={link('pdf')}><Icon n="download" /> PDF</a><a className="btn ghost" href={link('csv')}><Icon n="download" /> CSV</a></>} />
      <div className="row" style={{ gap: 8, marginBottom: 14 }}>{REL.map(([k, l, ic]) => <button key={k} className={`chip ${tipo === k ? 'on' : ''}`} onClick={() => setTipo(k)}><Icon n={ic} /> {l}</button>)}</div>
      <FilterBar f={f} setF={setF} obras={obras.data} showFase={false} />
      <Async q={q}>{(d: any) => (
        <>
          <DemoBanner show={d.demo} />
          <div className="grid g4">{d.resumo.map(([a, b]: any) => <Kpi key={a} v={b} l={a} />)}</div>
          {d.nota && <div className="alert info mt">{d.nota}</div>}
          {d.barras.length > 0 && <Card className="mt" title="Visão geral"><HBars max={d.barras[0].max} unit="" rows={d.barras.map((b: any) => ({ label: b.rotulo, value: b.valor }))} /></Card>}
          <Card className="mt" title={d.titulo}><div className="tablewrap"><table><thead><tr>{d.colunas.map((c: string) => <th key={c}>{c}</th>)}</tr></thead><tbody>{d.linhas.length ? d.linhas.map((l: any[], i: number) => <tr key={i}>{l.map((v, j) => <td key={j}>{v ?? '—'}</td>)}</tr>) : <tr><td colSpan={d.colunas.length}><Empty title="Nenhum registro no período/filtro" /></td></tr>}</tbody></table></div></Card>
        </>
      )}</Async>
    </>
  );
}
