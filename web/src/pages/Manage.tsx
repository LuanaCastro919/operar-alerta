import { useEffect, useMemo, useState } from 'react';
import { Link, navigate, useQuery } from '../lib/router';
import { Icon } from '../lib/icons';
import { api, qs, fmtDate, addDays, isoToday, STATUS_LABEL, RISCO_STATUS, NIVEL_CTRL } from '../lib/api';
import { Async, Card, Kpi, Badge, Empty, PageTitle, DemoBanner, nivelTone, useAsync, Loading, Confirm, Tabs, Modal, useToast, Field, useForm, Input, Select, Textarea } from '../lib/ui';
import { Delta } from '../lib/charts';
import { useAuth, useMeta } from '../lib/auth';
import { FormModal } from '../components/FormModal';
import { useObras, useArvore } from '../components/Filters';

const PROB = [1, 2, 3, 4, 5].map((v) => ({ value: v, label: `${v} — ${['Rara', 'Improvável', 'Possível', 'Provável', 'Quase certa'][v - 1]}` }));
const GRAV = [1, 2, 3, 4, 5].map((v) => ({ value: v, label: `${v} — ${['Leve', 'Baixa', 'Moderada', 'Alta', 'Muito alta'][v - 1]}` }));
const lvl = (p: number, g: number) => { const s = p * g; return s >= 20 ? 'Crítico' : s >= 10 ? 'Alto' : s >= 5 ? 'Moderado' : 'Baixo'; };
const OBRA_OPTS = (obras: any[]) => (obras || []).map((o) => ({ value: o.id, label: o.nome + (o.demo ? ' [DEMO]' : '') }));

// ============ Minha Obra
export function MinhaObra() {
  const { can } = useAuth(); const edit = can('registry.edit'); const obras = useObras(); const resp = useAsync(() => api.get('/api/responsaveis'), []);
  const [obraId, setObraId] = useState<any>(''); const [modal, setModal] = useState<any>(null); const [del, setDel] = useState<any>(null); const toast = useToast();
  useEffect(() => { if (!obraId && obras.data?.length) setObraId(obras.data[0].id); }, [obras.data]);
  const tree = useAsync(() => (obraId ? api.get(`/api/obras/${obraId}/arvore`) : Promise.resolve(null)), [obraId]);
  const reload = () => { tree.reload(); obras.reload(); };
  const respOpts = (resp.data || []).map((r: any) => ({ value: r.id, label: r.nome }));
  const equipesAll = (tree.data?.fases || []).flatMap((f: any) => f.frentes.flatMap((fr: any) => fr.equipes.map((e: any) => ({ value: e.id, label: `${f.nome} › ${fr.nome} › ${e.nome}` }))));
  const defs: Record<string, any> = {
    obra: { title: (m: any) => (m.id ? 'Editar obra' : 'Nova obra'), fields: [{ name: 'nome', label: 'Nome da obra' }, { name: 'endereco', label: 'Endereço' }, { name: 'status', label: 'Status', type: 'select', options: [{ value: 'ativa', label: 'Ativa' }, { value: 'pausada', label: 'Pausada' }, { value: 'concluida', label: 'Concluída' }] }, { name: 'responsavel_id', label: 'Responsável (gestão/SST)', type: 'select', options: respOpts, numeric: true, placeholder: 'Sem responsável' }], save: (m: any, f: any) => (m.id ? api.put(`/api/obras/${m.id}`, f) : api.post('/api/obras', f)) },
    fase: { title: (m: any) => (m.id ? 'Editar fase' : 'Nova fase'), fields: [{ name: 'nome', label: 'Nome da fase', placeholder: 'Ex.: Fundação' }, { name: 'ordem', label: 'Ordem (1 = primeira)', type: 'number' }], save: (m: any, f: any) => (m.id ? api.put(`/api/fases/${m.id}`, f) : api.post('/api/fases', { ...f, obra_id: obraId })) },
    frente: { title: (m: any) => (m.id ? 'Editar frente' : 'Nova frente de trabalho'), fields: [{ name: 'nome', label: 'Nome da frente' }], save: (m: any, f: any) => (m.id ? api.put(`/api/frentes/${m.id}`, f) : api.post('/api/frentes', { ...f, fase_id: m.fase_id })) },
    equipe: { title: (m: any) => (m.id ? 'Editar equipe' : 'Nova equipe'), fields: [{ name: 'nome', label: 'Nome da equipe' }, { name: 'responsavel_id', label: 'Responsável pela equipe', type: 'select', options: respOpts, numeric: true, placeholder: 'Sem responsável' }], save: (m: any, f: any) => (m.id ? api.put(`/api/equipes/${m.id}`, f) : api.post('/api/equipes', { ...f, frente_id: m.frente_id })) },
    trabalhador: { title: (m: any) => (m.id ? 'Editar trabalhador' : 'Novo trabalhador'), fields: [{ name: 'nome', label: 'Nome completo' }, { name: 'email', label: 'E-mail (login)', type: 'email' }, { name: 'funcao', label: 'Função', half: true }, { name: 'equipe_id', label: 'Equipe', type: 'select', options: equipesAll, numeric: true, half: true }, { name: 'senha', label: 'Senha', type: 'password', hint: 'Mínimo 8 caracteres. Em edição, deixe em branco para manter.' }, { name: 'ativo', label: 'Situação', type: 'select', options: [{ value: 'true', label: 'Ativo' }, { value: 'false', label: 'Inativo' }] }], save: (m: any, f: any) => (m.id ? api.put(`/api/trabalhadores/${m.id}`, f) : api.post('/api/trabalhadores', f)) },
  };
  const open = (kind: string, init: any = {}) => setModal({ kind, init });
  const doDel = async () => { try { await api.del(`/api/${del.path}/${del.id}`); toast('Excluído.'); setDel(null); reload(); } catch (e: any) { toast(e.message, 'err'); setDel(null); } };
  const T = tree.data;
  return (
    <>
      <PageTitle title="Minha Obra" sub="OBRA → FASE → FRENTE → EQUIPE → TRABALHADORES" actions={edit && <button className="btn" onClick={() => open('obra', { status: 'ativa' })}><Icon n="plus" /> Nova obra</button>} />
      {!edit && <div className="alert info">Seu perfil tem acesso somente de consulta ao cadastro.</div>}
      <Async q={obras}>{(list: any[]) => list.length === 0 ? <Empty icon="building" title="Nenhuma obra cadastrada">{edit ? 'Clique em "Nova obra" para começar.' : 'Peça ao administrador para cadastrar.'}</Empty> : (
        <>
          <div className="row" style={{ marginBottom: 14 }}><div className="field" style={{ margin: 0, minWidth: 280 }}><label htmlFor="ob">Obra</label><select id="ob" value={obraId} onChange={(e) => setObraId(e.target.value)}>{OBRA_OPTS(list).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div></div>
          {tree.loading && !T ? <Loading /> : T && (
            <>
              <DemoBanner show={!!T.obra.demo} />
              <Card title={T.obra.nome} actions={edit && <div className="row"><button className="btn sm ghost" onClick={() => open('obra', { ...T.obra, responsavel_id: T.obra.responsavel_id ?? '' })}><Icon n="edit" /> Editar obra</button><button className="btn sm" onClick={() => open('fase', { ordem: T.fases.length + 1 })}><Icon n="plus" /> Fase</button></div>}>
                <div className="row small muted" style={{ marginBottom: 12 }}><span>{T.obra.endereco || 'Sem endereço'}</span><Badge tone={T.obra.status === 'ativa' ? 'ok' : ''}>{T.obra.status}</Badge></div>
                <ul className="tree">{T.fases.map((fs: any) => (
                  <li key={fs.id}><div className="node l2"><Icon n="grid" /><span className="t">Fase: {fs.nome}</span><span className="grow" />{edit && <><button className="btn sm ghost" onClick={() => open('frente', { fase_id: fs.id })}><Icon n="plus" /> Frente</button><button className="iconbtn" aria-label="Editar fase" onClick={() => open('fase', fs)}><Icon n="edit" /></button><button className="iconbtn" aria-label="Excluir fase" onClick={() => setDel({ path: 'fases', id: fs.id, nome: fs.nome })}><Icon n="trash" /></button></>}</div>
                    <ul>{fs.frentes.map((fr: any) => (
                      <li key={fr.id}><div className="node l3"><Icon n="target" /><span className="t">Frente: {fr.nome}</span><span className="grow" />{edit && <><button className="btn sm ghost" onClick={() => open('equipe', { frente_id: fr.id })}><Icon n="plus" /> Equipe</button><button className="iconbtn" aria-label="Editar frente" onClick={() => open('frente', fr)}><Icon n="edit" /></button><button className="iconbtn" aria-label="Excluir frente" onClick={() => setDel({ path: 'frentes', id: fr.id, nome: fr.nome })}><Icon n="trash" /></button></>}</div>
                        <ul>{fr.equipes.map((eq: any) => (
                          <li key={eq.id}><div className="node"><Icon n="users" /><span className="t">Equipe: {eq.nome}</span><Badge>{eq.trabalhadores.length} trab.</Badge><span className="muted small">Resp.: {eq.responsavel_nome || '—'}</span><span className="grow" />{edit && <><button className="btn sm ghost" onClick={() => open('trabalhador', { equipe_id: eq.id, ativo: 'true' })}><Icon n="plus" /> Trabalhador</button><button className="iconbtn" aria-label="Editar equipe" onClick={() => open('equipe', { ...eq, responsavel_id: eq.responsavel_id ?? '' })}><Icon n="edit" /></button><button className="iconbtn" aria-label="Excluir equipe" onClick={() => setDel({ path: 'equipes', id: eq.id, nome: eq.nome })}><Icon n="trash" /></button></>}</div>
                            {eq.trabalhadores.length > 0 && <div className="tablewrap" style={{ margin: '6px 0 4px 22px' }}><table><tbody>{eq.trabalhadores.map((t: any) => <tr key={t.id}><td>{t.nome}</td><td className="muted">{t.funcao || '—'}</td><td className="muted small">{t.email}</td><td>{t.ativo ? <Badge tone="ok">Ativo</Badge> : <Badge>Inativo</Badge>}</td><td className="num">{edit && <button className="iconbtn" aria-label={`Editar ${t.nome}`} onClick={() => open('trabalhador', { ...t, ativo: String(!!t.ativo) })}><Icon n="edit" /></button>}</td></tr>)}</tbody></table></div>}
                          </li>))}</ul>
                      </li>))}</ul>
                  </li>))}</ul>
                {T.fases.length === 0 && <Empty title="Esta obra ainda não possui fases">{edit && 'Use o botão "Fase" para começar.'}</Empty>}
              </Card>
            </>
          )}
        </>
      )}</Async>
      {modal && <FormModal key={modal.kind + (modal.init.id || 'n')} title={defs[modal.kind].title(modal.init)} fields={defs[modal.kind].fields} initial={modal.init} onClose={() => setModal(null)} onSave={async (f) => { const r = await defs[modal.kind].save(modal.init, f); reload(); if (modal.kind === 'obra' && !modal.init.id && r?.id) setObraId(r.id); return r ?? {}; }} />}
      {del && <Confirm text={`Excluir "${del.nome}"? Esta ação não pode ser desfeita.`} onNo={() => setDel(null)} onYes={doDel} />}
    </>
  );
}

// ============ Matriz de riscos
function RiscoModal({ obras, init, onClose, onSaved }: any) {
  const meta = useMeta(); const [obra, setObra] = useState(init.obra_id || obras[0]?.id || ''); const arv = useArvore(obra);
  const fases = arv.data?.fases || [];
  return <FormModal wide title={init.id ? 'Editar risco' : 'Novo risco psicossocial'} initial={{ ...init, obra_id: obra, probabilidade: init.probabilidade ?? '', gravidade: init.gravidade ?? '', status: init.status || 'aberto' }} onClose={onClose}
    fields={[
      { name: 'obra_id', label: 'Obra', type: 'select', options: OBRA_OPTS(obras), numeric: true, half: true }, { name: 'fator', label: 'Fator', type: 'select', options: meta.fatores, half: true },
      { name: 'fase_id', label: 'Fase', type: 'select', options: fases.map((f: any) => ({ value: f.id, label: f.nome })), numeric: true, placeholder: 'Toda a obra', half: true },
      { name: 'frente_id', label: 'Frente', type: 'select', options: (fases.find((f: any) => f.id === init.fase_id)?.frentes || []).map((f: any) => ({ value: f.id, label: f.nome })), numeric: true, placeholder: 'Toda a fase', half: true },
      { name: 'evidencias', label: 'Evidências', type: 'textarea', placeholder: 'Ex.: aumento de citações no Mapa Psicossocial, relatos em DDS, observações de campo…' },
      { name: 'probabilidade', label: 'Probabilidade', type: 'select', options: PROB, numeric: true, half: true }, { name: 'gravidade', label: 'Gravidade', type: 'select', options: GRAV, numeric: true, half: true },
      { name: 'medida', label: 'Medida preventiva', type: 'textarea' }, { name: 'responsavel', label: 'Responsável', half: true }, { name: 'prazo', label: 'Prazo', type: 'date', half: true },
      { name: 'status', label: 'Status', type: 'select', options: Object.entries(RISCO_STATUS).map(([v, l]) => ({ value: v, label: l })) },
    ]}
    extra={(f: any, set: any) => { if (f.obra_id !== obra) setTimeout(() => setObra(f.obra_id), 0); return f.probabilidade && f.gravidade ? <div className="alert info">Nível calculado: <b>{lvl(f.probabilidade, f.gravidade)}</b> (pontuação {f.probabilidade * f.gravidade}). A avaliação deve ser realizada por profissional responsável.</div> : null; }}
    onSave={async (f) => { const r = init.id ? await api.put(`/api/riscos/${init.id}`, f) : await api.post('/api/riscos', f); onSaved(); return r; }} />;
}
export function Matriz() {
  const { can } = useAuth(); const edit = can('risks.edit'); const obras = useObras(); const [obra, setObra] = useState(''); const [nivel, setNivel] = useState('');
  const q = useAsync(() => api.get(`/api/riscos${qs({ obra, nivel })}`), [obra, nivel]); const [modal, setModal] = useState<any>(null); const [del, setDel] = useState<any>(null); const toast = useToast();
  return (
    <>
      <PageTitle title="Matriz de Riscos" sub="Apoio à avaliação técnica. Não substitui a avaliação do profissional de SST." actions={edit && <button className="btn" disabled={!obras.data?.length} onClick={() => setModal({})}><Icon n="plus" /> Novo risco</button>} />
      {!edit && <div className="alert info">Seu perfil tem acesso somente de consulta à matriz.</div>}
      <div className="card flat no-print" style={{ marginBottom: 16 }}><div className="filters"><div className="field"><label htmlFor="mo">Obra</label><select id="mo" value={obra} onChange={(e) => setObra(e.target.value)}><option value="">Todas</option>{OBRA_OPTS(obras.data).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div><div className="field"><label htmlFor="mn">Nível</label><select id="mn" value={nivel} onChange={(e) => setNivel(e.target.value)}><option value="">Todos</option>{['Baixo', 'Moderado', 'Alto', 'Crítico'].map((n) => <option key={n}>{n}</option>)}</select></div></div></div>
      <Async q={q}>{(l: any[]) => {
        const cell = (p: number, g: number) => l.filter((r) => r.probabilidade === p && r.gravidade === g && r.status !== 'encerrado').length;
        return (
          <>
            <div className="grid g-aside">
              <Card title="Mapa de calor (riscos abertos)"><div className="heatgrid"><div className="h" />{[1, 2, 3, 4, 5].map((g) => <div key={g} className="h">Grav. {g}</div>)}{[5, 4, 3, 2, 1].map((p) => <><div key={`p${p}`} className="h">Prob. {p}</div>{[1, 2, 3, 4, 5].map((g) => <div key={`${p}-${g}`} className={`c lv-${lvl(p, g)}`} title={`P${p} × G${g} = ${p * g} (${lvl(p, g)})`}>{cell(p, g) || ''}</div>)}</>)}</div></Card>
              <Card title="Como ler"><p className="small muted">Nível = probabilidade × gravidade (1 a 5).</p><div className="grid" style={{ gap: 6 }}>{[['Baixo', '1 a 4'], ['Moderado', '5 a 9'], ['Alto', '10 a 19'], ['Crítico', '20 a 25']].map(([n, r]) => <div key={n} className="row between"><span className={`badge lv-${n}`}>{n}</span><span className="small muted">{r}</span></div>)}</div></Card>
            </div>
            <div className="tablewrap mt"><table><thead><tr><th>Fator</th><th>Obra / Fase / Frente</th><th>Evidências</th><th className="num">P×G</th><th>Nível</th><th>Medida preventiva</th><th>Responsável</th><th>Prazo</th><th>Status</th><th /></tr></thead>
              <tbody>{l.length ? l.map((r) => <tr key={r.id}><td><b>{r.fator}</b>{r.demo ? <div><span className="demo-tag">DEMO</span></div> : null}</td><td>{r.obra_nome}<div className="muted small">{r.fase_nome || 'Toda a obra'}{r.frente_nome ? ` › ${r.frente_nome}` : ''}</div></td><td style={{ minWidth: 180 }}>{r.evidencias || '—'}</td><td className="num">{r.probabilidade}×{r.gravidade}={r.pontuacao}</td><td><Badge tone={nivelTone(r.nivel)}>{r.nivel}</Badge></td><td style={{ minWidth: 180 }}>{r.medida || '—'}</td><td>{r.responsavel || '—'}</td><td>{fmtDate(r.prazo)}</td><td>{RISCO_STATUS[r.status]}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{can('actions.edit') && <button className="iconbtn" title="Criar ação a partir deste risco" aria-label="Criar ação" onClick={() => navigate(`/app/plano${qs({ novo: 1, obra: r.obra_id, fase: r.fase_id, frente: r.frente_id, fator: r.fator, risco: r.id, evidencias: r.evidencias, medida: r.medida })}`)}><Icon n="list" /></button>}{edit && <><button className="iconbtn" aria-label="Editar" onClick={() => setModal(r)}><Icon n="edit" /></button><button className="iconbtn" aria-label="Excluir" onClick={() => setDel(r)}><Icon n="trash" /></button></>}</td></tr>) : <tr><td colSpan={10}><Empty title="Nenhum risco cadastrado" /></td></tr>}</tbody></table></div>
          </>
        );
      }}</Async>
      {modal && obras.data && <RiscoModal obras={obras.data} init={modal} onClose={() => setModal(null)} onSaved={q.reload} />}
      {del && <Confirm text={`Excluir o risco "${del.fator}"?`} onNo={() => setDel(null)} onYes={async () => { try { await api.del(`/api/riscos/${del.id}`); toast('Risco excluído.'); q.reload(); } catch (e: any) { toast(e.message, 'err'); } setDel(null); }} />}
    </>
  );
}

// ============ Plano de ação
const ST_TONE: any = { pendente: 'warn', em_andamento: 'cyan', concluida: 'ok', em_reavaliacao: 'navy' };
function AcaoModal({ obras, init, onClose, onSaved }: any) {
  const meta = useMeta(); const [obra, setObra] = useState(init.obra_id || obras[0]?.id || ''); const arv = useArvore(obra); const fases = arv.data?.fases || []; const riscos = useAsync(() => api.get(`/api/riscos${qs({ obra })}`), [obra]);
  return <FormModal wide title={init.id ? 'Editar ação' : 'Nova ação preventiva'} initial={{ nivel_controle: 1, status: 'pendente', ...init, obra_id: obra }} onClose={onClose}
    fields={[
      { name: 'obra_id', label: 'Obra', type: 'select', options: OBRA_OPTS(obras), numeric: true, half: true }, { name: 'fator', label: 'Fator identificado', type: 'select', options: meta.fatores, half: true },
      { name: 'fase_id', label: 'Fase', type: 'select', options: fases.map((f: any) => ({ value: f.id, label: f.nome })), numeric: true, placeholder: 'Toda a obra', half: true },
      { name: 'frente_id', label: 'Frente', type: 'select', options: (fases.find((f: any) => f.id === init.fase_id)?.frentes || []).map((f: any) => ({ value: f.id, label: f.nome })), numeric: true, placeholder: 'Toda a fase', half: true },
      { name: 'risco_id', label: 'Risco da matriz (opcional)', type: 'select', options: (riscos.data || []).map((r: any) => ({ value: r.id, label: `${r.fator} · ${r.fase_nome || 'obra'} · ${r.nivel}` })), numeric: true, placeholder: 'Sem vínculo' },
      { name: 'evidencias', label: 'Evidências', type: 'textarea' }, { name: 'medida', label: 'Medida preventiva', type: 'textarea' },
      { name: 'nivel_controle', label: 'Nível da medida (cartilha)', type: 'select', options: Object.entries(NIVEL_CTRL).map(([v, l]) => ({ value: Number(v), label: l })), numeric: true, hint: 'Priorize o nível 1: atuar na organização do trabalho.' },
      { name: 'responsavel', label: 'Responsável', half: true }, { name: 'prazo', label: 'Prazo', type: 'date', half: true },
      { name: 'indicador', label: 'Indicador de eficácia', hint: 'Ex.: citações de "Sobrecarga" nos check-ins da fase.' }, { name: 'verificacao', label: 'Forma de verificação', hint: 'Ex.: comparar 4 semanas antes e depois no Mapa Psicossocial.' },
      { name: 'status', label: 'Status', type: 'select', options: Object.entries(STATUS_LABEL).map(([v, l]) => ({ value: v, label: l })) },
    ]}
    extra={(f: any) => { if (f.obra_id !== obra) setTimeout(() => setObra(f.obra_id), 0); return null; }}
    onSave={async (f) => { const r = init.id ? await api.put(`/api/acoes/${init.id}`, f) : await api.post('/api/acoes', f); onSaved(); return r; }} />;
}
function Historico({ acao, onClose }: any) {
  const h = useAsync(() => api.get(`/api/acoes/${acao.id}/historico`), []); const ef = useAsync(() => api.get(`/api/acoes/${acao.id}/eficacia`), []);
  return (
    <Modal title={`Histórico — ${acao.fator}`} onClose={onClose}>
      <p className="muted">{acao.medida}</p>
      <h4>Reavaliação do indicador</h4>
      <Async q={ef}>{(e: any) => <div className="grid g3"><Kpi v={e.antes.suprimido ? 'oculto' : e.antes.pct != null ? `${e.antes.pct}%` : '—'} l="Citações do fator — 4 sem. antes da ação" /><Kpi v={e.depois.suprimido ? 'oculto' : e.depois.checkins ? `${e.depois.pct}%` : 'sem dados'} l="4 sem. após a referência" /><div className="card kpi"><div className="v"><Delta v={e.delta} /></div><div className="l">Variação (apoio à decisão, não prova causa)</div></div></div>}</Async>
      <h4 className="mt">Histórico de status</h4>
      <Async q={h}>{(l: any[]) => <div className="hist">{l.map((x) => <div key={x.id}><b>{x.de ? `${STATUS_LABEL[x.de]} → ` : ''}{STATUS_LABEL[x.para]}</b> <span className="muted small">· {x.usuario_nome} · {fmtDate(x.criado_em?.slice(0, 10))}</span>{x.nota && <div className="small">{x.nota}</div>}</div>)}</div>}</Async>
    </Modal>
  );
}
export function Plano() {
  const { can } = useAuth(); const edit = can('actions.edit'); const obras = useObras(); const query = useQuery(); const toast = useToast();
  const [obra, setObra] = useState(''); const [st, setSt] = useState(''); const q = useAsync(() => api.get(`/api/acoes${qs({ obra, status: st })}`), [obra, st]);
  const [modal, setModal] = useState<any>(null); const [hist, setHist] = useState<any>(null); const [del, setDel] = useState<any>(null);
  const all = useAsync(() => api.get(`/api/acoes${qs({ obra })}`), [obra, q.data]);
  useEffect(() => { if (query.get('novo') && obras.data) { const n = (k: string) => (query.get(k) ? Number(query.get(k)) : undefined); setModal({ obra_id: n('obra'), fase_id: n('fase'), frente_id: n('frente'), fator: query.get('fator') || '', risco_id: n('risco'), evidencias: query.get('evidencias') || '', medida: query.get('medida') || '' }); navigate('/app/plano', true); } }, [obras.data]);
  const setStatus = async (a: any, status: string) => { try { await api.patch(`/api/acoes/${a.id}/status`, { status }); toast(`Status: ${STATUS_LABEL[status]}`); q.reload(); } catch (e: any) { toast(e.message, 'err'); } };
  const counts = (s: string) => (all.data || []).filter((a: any) => a.status === s).length;
  return (
    <>
      <PageTitle title="Plano de Ação" sub="Medidas preventivas em três níveis, com responsável, prazo, indicador de eficácia e histórico." actions={edit && <button className="btn" disabled={!obras.data?.length} onClick={() => setModal({})}><Icon n="plus" /> Nova ação</button>} />
      {!edit && <div className="alert info">Seu perfil tem acesso somente de consulta ao plano de ação.</div>}
      <div className="grid g4" style={{ marginBottom: 16 }}>{Object.entries(STATUS_LABEL).map(([k, l]) => <button key={k} className={`card kpi ${st === k ? 'amber' : ''}`} style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit' }} onClick={() => setSt(st === k ? '' : k)} aria-pressed={st === k}><div className="v">{counts(k)}</div><div className="l">{l}{st === k ? ' (filtrando)' : ''}</div></button>)}</div>
      <div className="card flat no-print" style={{ marginBottom: 16 }}><div className="filters"><div className="field"><label htmlFor="po">Obra</label><select id="po" value={obra} onChange={(e) => setObra(e.target.value)}><option value="">Todas</option>{OBRA_OPTS(obras.data).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div></div></div>
      <Async q={q}>{(l: any[]) => (
        <div className="tablewrap"><table><thead><tr><th>Fator / Medida</th><th>Obra / Fase</th><th>Nível</th><th>Responsável</th><th>Prazo</th><th>Indicador / Verificação</th><th>Status</th><th /></tr></thead>
          <tbody>{l.length ? l.map((a) => <tr key={a.id}><td style={{ minWidth: 220 }}><b>{a.fator}</b>{a.demo ? <> <span className="demo-tag">DEMO</span></> : null}<div>{a.medida}</div>{a.evidencias && <div className="muted small">Evidências: {a.evidencias}</div>}</td><td>{a.obra_nome}<div className="muted small">{a.fase_nome || 'Toda a obra'}{a.frente_nome ? ` › ${a.frente_nome}` : ''}</div></td><td className="small">{NIVEL_CTRL[a.nivel_controle]}</td><td>{a.responsavel}</td><td>{fmtDate(a.prazo)}{a.atrasada ? <div><Badge tone="bad">Atrasada</Badge></div> : null}</td><td className="small" style={{ minWidth: 180 }}>{a.indicador}<div className="muted">{a.verificacao}</div></td>
            <td>{edit ? <select aria-label="Status" className="input" style={{ minWidth: 140 }} value={a.status} onChange={(e) => setStatus(a, e.target.value)}>{Object.entries(STATUS_LABEL).map(([v, lb]) => <option key={v} value={v}>{lb}</option>)}</select> : <Badge tone={ST_TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge>}</td>
            <td style={{ whiteSpace: 'nowrap' }}><button className="iconbtn" title="Histórico e reavaliação" aria-label="Histórico" onClick={() => setHist(a)}><Icon n="clock" /></button>{edit && <button className="iconbtn" aria-label="Editar" onClick={() => setModal(a)}><Icon n="edit" /></button>}{can('actions.delete') && <button className="iconbtn" aria-label="Excluir" onClick={() => setDel(a)}><Icon n="trash" /></button>}</td></tr>) : <tr><td colSpan={8}><Empty title="Nenhuma ação encontrada" /></td></tr>}</tbody></table></div>
      )}</Async>
      {modal && obras.data && <AcaoModal obras={obras.data} init={modal} onClose={() => setModal(null)} onSaved={q.reload} />}
      {hist && <Historico acao={hist} onClose={() => setHist(null)} />}
      {del && <Confirm text={`Excluir a ação "${del.fator}"? O histórico também será removido.`} onNo={() => setDel(null)} onYes={async () => { try { await api.del(`/api/acoes/${del.id}`); toast('Ação excluída.'); q.reload(); } catch (e: any) { toast(e.message, 'err'); } setDel(null); }} />}
    </>
  );
}

// ============ Diário
export function Diario() {
  const { can } = useAuth(); const edit = can('diary.edit'); const obras = useObras(); const meta = useMeta(); const toast = useToast();
  const [obra, setObra] = useState(''); useEffect(() => { if (!obra && obras.data?.length) setObra(String(obras.data[0].id)); }, [obras.data]);
  const q = useAsync(() => (obra ? api.get(`/api/diario${qs({ obra })}`) : Promise.resolve([])), [obra]); const acoes = useAsync(() => (obra ? api.get(`/api/acoes${qs({ obra })}`) : Promise.resolve([])), [obra]);
  const [modal, setModal] = useState<any>(null); const [del, setDel] = useState<any>(null);
  const weeks = useMemo(() => { const m = new Map<string, any[]>(); (q.data || []).forEach((x: any) => { if (!m.has(x.semana)) m.set(x.semana, []); m.get(x.semana)!.push(x); }); return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)); }, [q.data]);
  const obraSel = (obras.data || []).find((o: any) => String(o.id) === String(obra));
  const TIPO: any = { observacao: ['Acontecimento coletivo', 'warn'], acao: ['Ação realizada', 'cyan'], resultado: ['Resultado observado', 'ok'] };
  return (
    <>
      <PageTitle title="Diário Psicossocial da Obra" sub="Linha do tempo coletiva e agregada. Não registre nomes nem situações individuais." actions={edit && <button className="btn" disabled={!obra} onClick={() => setModal({ data: isoToday(), tipo: 'observacao', obra_id: Number(obra) })}><Icon n="plus" /> Novo registro</button>} />
      {!edit && <div className="alert info">Seu perfil tem acesso somente de consulta ao diário.</div>}
      <div className="card flat no-print" style={{ marginBottom: 16 }}><div className="filters"><div className="field"><label htmlFor="do">Obra</label><select id="do" value={obra} onChange={(e) => setObra(e.target.value)}>{OBRA_OPTS(obras.data).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div></div></div>
      <DemoBanner show={!!obraSel?.demo} />
      <Async q={q}>{(l: any[]) => weeks.length === 0 ? <Empty icon="timeline" title="Nenhum registro ainda">Nada é gerado automaticamente: o diário reúne apenas o que a equipe registra.</Empty> : (
        <div className="timeline">{weeks.map(([sem, items]) => <div className="tl-week" key={sem}><h4>SEMANA {items[0].semana_num} · {fmtDate(sem)}</h4>{items.map((x: any) => <div key={x.id} className={`tl-item ${x.tipo}`}><div className="row between"><div><Badge tone={TIPO[x.tipo][1]}>{TIPO[x.tipo][0]}</Badge> {x.fator && <Badge>{x.fator}</Badge>}<h3 style={{ margin: '6px 0 2px' }}>{x.titulo}</h3></div>{edit && <div className="no-print"><button className="iconbtn" aria-label="Editar" onClick={() => setModal(x)}><Icon n="edit" /></button><button className="iconbtn" aria-label="Excluir" onClick={() => setDel(x)}><Icon n="trash" /></button></div>}</div>{x.descricao && <p className="mb0">{x.descricao}</p>}<div className="muted small mt">{fmtDate(x.data)}{x.responsavel ? ` · Responsável: ${x.responsavel}` : ''}</div>{x.acao_id && <div className="small mt"><Icon n="list" /> Ação relacionada: {x.acao_medida?.slice(0, 90)} <Badge tone={ST_TONE[x.acao_status]}>{STATUS_LABEL[x.acao_status]}</Badge></div>}</div>)}</div>)}</div>
      )}</Async>
      {modal && <FormModal title={modal.id ? 'Editar registro' : 'Novo registro do diário'} initial={{ ...modal, obra_id: Number(obra), acao_id: modal.acao_id ?? '' }} onClose={() => setModal(null)}
        fields={[{ name: 'data', label: 'Data', type: 'date', half: true }, { name: 'tipo', label: 'Tipo', type: 'select', half: true, options: [{ value: 'observacao', label: 'Acontecimento coletivo' }, { value: 'acao', label: 'Ação realizada' }, { value: 'resultado', label: 'Resultado observado' }] }, { name: 'titulo', label: 'Título', placeholder: 'Ex.: Aumento de relatos de pressão por prazo' }, { name: 'descricao', label: 'Descrição', type: 'textarea' }, { name: 'fator', label: 'Fator relacionado', type: 'select', options: meta.fatores, placeholder: 'Nenhum', half: true }, { name: 'responsavel', label: 'Responsável', half: true }, { name: 'acao_id', label: 'Relacionar a uma ação do plano', type: 'select', numeric: true, placeholder: 'Nenhuma', options: (acoes.data || []).map((a: any) => ({ value: a.id, label: `${a.fator}: ${a.medida.slice(0, 60)}` })) }]}
        onSave={async (f) => { const body = { ...f, obra_id: Number(obra) }; const r = modal.id ? await api.put(`/api/diario/${modal.id}`, body) : await api.post('/api/diario', body); q.reload(); return r; }} />}
      {del && <Confirm text={`Excluir o registro "${del.titulo}"?`} onNo={() => setDel(null)} onYes={async () => { try { await api.del(`/api/diario/${del.id}`); toast('Registro excluído.'); q.reload(); } catch (e: any) { toast(e.message, 'err'); } setDel(null); }} />}
    </>
  );
}

// ============ Gerador de DDS
export function DdsGerador() {
  const { can, user } = useAuth(); const edit = can('dds.edit'); const meta = useMeta(); const toast = useToast(); const obras = useObras();
  const [tema, setTema] = useState(''); const [obra, setObra] = useState(''); const [d, setD] = useState<any>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState<any>({}); const list = useAsync(() => api.get('/api/dds'), []);
  const gen = async () => { if (!tema) return; setBusy(true); try { setD(await api.post('/api/dds/gerar', { tema, obra_id: obra ? Number(obra) : undefined })); setErr({}); } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); } };
  const save = async () => { setBusy(true); setErr({}); try { const body = { ...d, obra_id: d.obra_id ?? undefined }; if (d.id) await api.put(`/api/dds/${d.id}`, body); else { const r = await api.post('/api/dds', body); setD({ ...d, id: r.id }); } toast('DDS salvo.'); list.reload(); } catch (e: any) { setErr(e.campos || {}); toast(e.message, 'err'); } finally { setBusy(false); } };
  const F = ({ k, label, area }: any) => <Field label={label} error={err[k]} id={k}>{area ? <textarea id={k} value={d[k] || ''} onChange={(e) => setD({ ...d, [k]: e.target.value })} /> : <input id={k} value={d[k] || ''} onChange={(e) => setD({ ...d, [k]: e.target.value })} />}</Field>;
  return (
    <>
      <PageTitle title="Gerador de DDS" sub="Roteiros de Diálogo Diário de Segurança de 5 a 10 minutos: gere, edite, salve e imprima." />
      <div className="no-print">
        {edit && <Card title="Gerar roteiro"><div className="filters"><div className="field"><label htmlFor="t">Tema</label><select id="t" value={tema} onChange={(e) => setTema(e.target.value)}><option value="">Selecione…</option>{meta.temasDds.map((t: string) => <option key={t}>{t}</option>)}</select></div><div className="field"><label htmlFor="ob">Usar dado coletivo da obra (opcional)</label><select id="ob" value={obra} onChange={(e) => setObra(e.target.value)}><option value="">Não usar</option>{OBRA_OPTS(obras.data).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div><button className="btn amber" disabled={!tema || busy} onClick={gen}>{busy ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Icon n="refresh" />} Gerar roteiro</button></div></Card>}
        {d && edit && <Card className="mt" title="Editar roteiro" actions={<div className="row"><button className="btn" disabled={busy} onClick={save}>Salvar</button><button className="btn ghost" onClick={() => window.print()}><Icon n="print" /> Imprimir</button></div>}><F k="titulo" label="Título" /><F k="objetivo" label="Objetivo" area /><F k="mensagem" label="Mensagem principal" area /><F k="pergunta" label="Pergunta para a equipe" area /><F k="orientacao" label="Orientação preventiva" area /><F k="fechamento" label="Fechamento" area /></Card>}
      </div>
      {d && <div className="print-only dds-sheet mt"><h2>{d.titulo}</h2><h4>Tema</h4><p>{d.tema}</p><h4>Objetivo</h4><p>{d.objetivo}</p><h4>Mensagem principal</h4><p>{d.mensagem}</p><h4>Pergunta para a equipe</h4><p>{d.pergunta}</p><h4>Orientação preventiva</h4><p>{d.orientacao}</p><h4>Fechamento</h4><p>{d.fechamento}</p><p style={{ marginTop: 28 }}>Data: ____/____/______ &nbsp; Responsável: ______________________ &nbsp; Participantes (lista de presença anexa)</p></div>}
      <div className="no-print"><h2 className="mt2">Roteiros salvos</h2>
        <Async q={list}>{(l: any[]) => l.length === 0 ? <Empty title="Nenhum roteiro salvo" /> : <div className="grid g2">{l.map((x) => <Card key={x.id}><Badge tone="cyan">{x.tema}</Badge><h3 className="mt">{x.titulo}</h3><p className="muted small">{x.mensagem.slice(0, 160)}…</p><div className="row"><button className="btn sm ghost" onClick={() => { setD(x); setTema(x.tema); window.scrollTo(0, 0); }}>{edit ? 'Abrir / editar' : 'Visualizar'}</button><button className="btn sm ghost" onClick={() => { setD(x); setTimeout(() => window.print(), 100); }}><Icon n="print" /> Imprimir</button>{edit && (x.criado_por === user.id || ['admin', 'sst'].includes(user.role)) && <button className="iconbtn" aria-label="Excluir" onClick={async () => { try { await api.del(`/api/dds/${x.id}`); toast('Roteiro excluído.'); list.reload(); if (d?.id === x.id) setD(null); } catch (e: any) { toast(e.message, 'err'); } }}><Icon n="trash" /></button>}</div></Card>)}</div>}</Async>
        {d && !edit && <Card className="mt" title={d.titulo}><p><b>Objetivo:</b> {d.objetivo}</p><p><b>Mensagem:</b> {d.mensagem}</p><p><b>Pergunta:</b> {d.pergunta}</p><p><b>Orientação:</b> {d.orientacao}</p><p><b>Fechamento:</b> {d.fechamento}</p></Card>}
      </div>
    </>
  );
}

// ============ Usuários e privacidade
export function Usuarios() {
  const meta = useMeta(); const toast = useToast(); const obras = useObras(); const q = useAsync(() => api.get('/api/users'), []); const st = useAsync(() => api.get('/api/settings'), []); const [modal, setModal] = useState<any>(null); const [k, setK] = useState<any>(null);
  useEffect(() => { if (st.data) setK(st.data.min_grupo); }, [st.data]);
  const equipes = useAsync(async () => { const os = await api.get('/api/obras'); const out: any[] = []; for (const o of os) { const t = await api.get(`/api/obras/${o.id}/arvore`); t.fases.forEach((f: any) => f.frentes.forEach((fr: any) => fr.equipes.forEach((e: any) => out.push({ value: e.id, label: `${o.nome} › ${f.nome} › ${e.nome}` })))); } return out; }, []);
  const saveK = async () => { try { await api.put('/api/settings', { min_grupo: Number(k) }); toast('Tamanho mínimo de grupo atualizado.'); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <>
      <PageTitle title="Usuários e privacidade" sub="Perfis, permissões e regras de anonimização." actions={<button className="btn" onClick={() => setModal({ role: 'trabalhador', ativo: 'true' })}><Icon n="plus" /> Novo usuário</button>} />
      <Card title="Anonimização: mínimo de respondentes por grupo" className="mb0"><div className="row"><div className="field" style={{ margin: 0 }}><label htmlFor="k">Mínimo (3 a 30)</label><input id="k" type="number" min={3} max={30} value={k ?? ''} onChange={(e) => setK(e.target.value)} style={{ width: 120 }} /></div><button className="btn" onClick={saveK}>Salvar</button></div><p className="small muted mb0 mt">Indicadores de fase, frente, equipe ou período com menos respondentes distintos do que este número são ocultados para todos os perfis.</p></Card>
      <h2 className="mt2">Usuários</h2>
      <Async q={q}>{(l: any[]) => <div className="tablewrap"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Escopo de obra</th><th>Situação</th><th /></tr></thead><tbody>{l.map((u) => <tr key={u.id}><td>{u.nome} {u.demo ? <span className="demo-tag">DEMO</span> : null}</td><td>{u.email}</td><td>{meta.roles[u.role]}</td><td>{u.obra_nome || (u.role === 'trabalhador' ? 'Pela equipe' : 'Todas')}</td><td>{u.ativo ? <Badge tone="ok">Ativo</Badge> : <Badge>Inativo</Badge>}</td><td><button className="iconbtn" aria-label={`Editar ${u.nome}`} onClick={() => setModal({ ...u, ativo: String(!!u.ativo), obra_id: u.obra_id ?? '', equipe_id: u.equipe_id ?? '' })}><Icon n="edit" /></button></td></tr>)}</tbody></table></div>}</Async>
      {modal && <FormModal title={modal.id ? 'Editar usuário' : 'Novo usuário'} initial={modal} onClose={() => setModal(null)}
        fields={[{ name: 'nome', label: 'Nome' }, { name: 'email', label: 'E-mail', type: 'email' }, { name: 'role', label: 'Perfil', type: 'select', options: Object.entries(meta.roles).map(([v, l]) => ({ value: v, label: l as string })), half: true }, { name: 'funcao', label: 'Função', half: true }, { name: 'obra_id', label: 'Restringir a uma obra (opcional)', type: 'select', numeric: true, placeholder: 'Todas as obras', options: OBRA_OPTS(obras.data || []), hint: 'Usuário vinculado só enxerga a obra escolhida.' }, { name: 'equipe_id', label: 'Equipe (obrigatório para trabalhador)', type: 'select', numeric: true, placeholder: 'Nenhuma', options: equipes.data || [] }, { name: 'senha', label: 'Senha', type: 'password', hint: 'Mínimo 8 caracteres. Em edição, deixe em branco para manter.' }, { name: 'ativo', label: 'Situação', type: 'select', options: [{ value: 'true', label: 'Ativo' }, { value: 'false', label: 'Inativo' }] }]}
        onSave={async (f) => { const r = modal.id ? await api.put(`/api/users/${modal.id}`, f) : await api.post('/api/users', f); q.reload(); return r; }} />}
    </>
  );
}
