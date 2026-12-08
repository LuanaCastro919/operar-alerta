import { useEffect, useRef, useState } from 'react';
import { Link, navigate } from '../lib/router';
import { Icon } from '../lib/icons';
import { api, fmtDate, ApiError } from '../lib/api';
import { Async, Card, Empty, Loading, ErrorBox, PageTitle, Badge, useAsync, useToast, DemoBanner } from '../lib/ui';
import { useMeta } from '../lib/auth';
import { QUICK_TIPS, PILULAS } from './content';

export const WTitle = ({ t, sub }: { t: string; sub?: string }) => <PageTitle title={t} sub={sub} />;

function ContextCard({ home, onDone }: { home: any; onDone: () => void }) {
  const meta = useMeta(); const toast = useToast();
  const [ask, setAsk] = useState<'' | 'nao'>(''); const [motivo, setMotivo] = useState(''); const [obs, setObs] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const send = async (confirmado: boolean) => {
    if (busy) return; setBusy(true); setErr('');
    try { await api.post('/api/worker/context', { confirmado, motivo: confirmado ? undefined : motivo, observacao: obs || undefined }); toast(confirmado ? 'Contexto confirmado.' : 'Divergência registrada. Obrigado!'); onDone(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  if (home.confirmacao) return <div className="alert ok" role="status"><Icon n="check" /> {home.confirmacao.confirmado ? 'Contexto de trabalho confirmado para hoje.' : `Divergência de contexto registrada (${home.confirmacao.motivo}).`}</div>;
  return (
    <Card title="Este é o seu local de trabalho hoje?">
      <p className="muted">{home.contexto.obra} · {home.contexto.fase} · {home.contexto.frente} · {home.contexto.equipe}</p>
      {err && <div className="alert err" role="alert">{err}</div>}
      {ask === '' ? (
        <div className="row"><button className="btn lg" disabled={busy} onClick={() => send(true)}><Icon n="check" /> Sim</button><button className="btn ghost lg" onClick={() => setAsk('nao')}>Não</button></div>
      ) : (
        <div className="fade-in">
          <b>O que aconteceu?</b>
          <div className="grid" style={{ gap: 8, margin: '10px 0' }}>{meta.motivos.map((m: string) => <label key={m} className="chip" style={{ borderRadius: 10 }}><input type="radio" name="motivo" checked={motivo === m} onChange={() => setMotivo(m)} /> {m}</label>)}</div>
          {motivo === 'Outro' && <div className="field"><label htmlFor="o">Conte brevemente (opcional)</label><input id="o" maxLength={300} value={obs} onChange={(e) => setObs(e.target.value)} /></div>}
          <div className="row"><button className="btn" disabled={!motivo || busy} onClick={() => send(false)}>Registrar</button><button className="btn ghost" onClick={() => setAsk('')}>Voltar</button></div>
        </div>
      )}
    </Card>
  );
}
const FACE: Record<string, string> = { verde: '🟢', amarelo: '🟡', vermelho: '🔴' };
function Resultado({ nivel, resultado, aviso }: { nivel: string; resultado: any; aviso: string }) {
  return (
    <div className={`result ${nivel} fade-in`} role="status">
      <h2 style={{ marginBottom: 6 }}>{FACE[nivel]} {resultado.titulo}</h2><p>{resultado.mensagem}</p>
      <b>Sugestões para agora</b><ul>{resultado.conteudos.map((c: string) => <li key={c}>{c}</li>)}</ul>
      <div className="row no-print">
        {resultado.procurarResponsavel && <Link to="/trabalhador/ajuda" className="btn danger"><Icon n="help" /> Canal de apoio</Link>}
        <Link to="/trabalhador/pilulas" className="btn"><Icon n="heart" /> Pílulas de bem-estar</Link><Link to="/trabalhador/conteudos" className="btn ghost">Conteúdos rápidos</Link>
      </div>
      <p className="small muted mt mb0">{aviso}</p>
    </div>
  );
}

export function WorkerHome() {
  const q = useAsync(() => api.get('/api/worker/home'), []);
  return (
    <Async q={q}>{(h: any) => (
      <>
        <DemoBanner show={!!h.contexto?.demo} />
        <div className="w-hero">
          <h1>BOM TRABALHO!</h1><div style={{ fontSize: '1.15rem' }}>{h.nome}</div>
          {h.contexto ? <div className="chips"><span><b>Obra</b>{h.contexto.obra}</span><span><b>Fase</b>{h.contexto.fase}</span><span><b>Frente</b>{h.contexto.frente}</span><span><b>Equipe</b>{h.contexto.equipe}</span></div> : <div className="alert warn mt">Seu cadastro ainda não está vinculado a uma obra/equipe. Procure o administrador.</div>}
        </div>
        {h.contexto && <div className="mt"><ContextCard home={h} onDone={q.reload} /></div>}
        {h.checkinHoje ? <div className="mt"><Resultado nivel={h.checkinHoje.nivel} resultado={h.checkinHoje.resultado} aviso={h.checkinHoje.aviso} /></div> : h.contexto && (
          <Card className="mt"><div className="row between"><div><h3 style={{ marginBottom: 2 }}>Como você está hoje?</h3><span className="muted">Leva menos de um minuto. Suas respostas individuais não são exibidas à gestão.</span></div><button className="btn amber lg" disabled={!h.confirmacao} onClick={() => navigate('/trabalhador/checkin')}>Fazer check-in <Icon n="arrow" /></button></div>{!h.confirmacao && <p className="small muted mt mb0">Confirme o local de trabalho acima para liberar o check-in.</p>}</Card>
        )}
        <div className="grid g4 mt">{[['/trabalhador/conteudos', 'bulb', 'Conteúdos rápidos'], ['/trabalhador/pilulas', 'heart', 'Pílulas de bem-estar'], ['/trabalhador/dds', 'users', 'DDS'], ['/trabalhador/historico', 'clock', 'Meu histórico']].map(([to, ic, l]) => <Link key={to} to={to} className="card" style={{ textDecoration: 'none', color: 'inherit', display: 'flex', gap: 10, alignItems: 'center' }}><Icon n={ic} size={22} /> <b>{l}</b></Link>)}</div>
      </>
    )}</Async>
  );
}

export function Checkin() {
  const meta = useMeta(); const q = useAsync(() => api.get('/api/worker/home'), []);
  const [nivel, setNivel] = useState(''); const [fat, setFat] = useState<string[]>([]); const [obs, setObs] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [fieldErr, setFieldErr] = useState('');
  const [done, setDone] = useState<any>(null); const lock = useRef(false);
  const toggle = (f: string) => setFat((s) => (s.includes(f) ? s.filter((x) => x !== f) : s.length < 3 ? [...s, f] : s));
  const send = async () => {
    if (lock.current) return; // evita duplicidade por clique repetido
    setErr(''); setFieldErr('');
    if (!nivel) { setErr('Escolha como você está hoje.'); return; }
    if (nivel !== 'verde' && fat.length === 0) { setFieldErr('Selecione de 1 a 3 fatores que afetaram o seu dia.'); return; }
    lock.current = true; setBusy(true);
    try { const r = await api.post('/api/worker/checkin', { nivel, fatores: fat, observacoes: obs || undefined }); setDone(r); }
    catch (e: any) { if (e instanceof ApiError && e.status === 409 && e.data?.resultado) setDone(e.data); else { setErr(e.message); lock.current = false; } }
    finally { setBusy(false); }
  };
  return (
    <>
      <PageTitle title="Check-in" sub="Como você está hoje?" />
      <Async q={q}>{(h: any) => done ? <Resultado nivel={done.nivel} resultado={done.resultado} aviso={done.aviso} /> : h.checkinHoje ? <Resultado nivel={h.checkinHoje.nivel} resultado={h.checkinHoje.resultado} aviso={h.checkinHoje.aviso} /> : !h.confirmacao ? <ContextCard home={h} onDone={q.reload} /> : (
        <div className="grid" style={{ gap: 18, maxWidth: 860 }}>
          {err && <div className="alert err" role="alert">{err}</div>}
          <Card title="Como você está hoje?">
            <div className="big-choice" role="radiogroup" aria-label="Como você está hoje">
              {[['verde', '🟢', 'Estou bem.'], ['amarelo', '🟡', 'Estou tendo algumas dificuldades.'], ['vermelho', '🔴', 'Estou muito sobrecarregado(a).']].map(([k, e, l]) => <button key={k} role="radio" aria-checked={nivel === k} className={`${k} ${nivel === k ? 'on' : ''}`} onClick={() => setNivel(k)}><span className="face">{e}</span><span>{l}</span></button>)}
            </div>
          </Card>
          {nivel && <Card title="O que mais afetou seu dia hoje?" className="fade-in">
            <p className="muted small">Escolha até três{nivel === 'verde' ? ' (opcional)' : ''}. Selecionados: {fat.length}/3</p>
            <div className="row" style={{ gap: 8 }}>{meta.fatores.map((f: string) => <button key={f} className={`chip ${fat.includes(f) ? 'on' : ''}`} aria-pressed={fat.includes(f)} disabled={!fat.includes(f) && fat.length >= 3} onClick={() => toggle(f)}>{f}</button>)}</div>
            {fieldErr && <div className="alert err mt" role="alert">{fieldErr}</div>}
            <div className="field mt"><label htmlFor="obs">Observações (opcional)</label><textarea id="obs" maxLength={500} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Se quiser, escreva algo. Só você vê este texto." /><span className="hint">Suas observações não aparecem para a gestão. Evite citar nomes.</span></div>
            <button className="btn amber lg" disabled={busy} onClick={send}>{busy ? <span className="spinner" style={{ width: 16, height: 16 }} /> : <Icon n="check" />} Enviar check-in</button>
          </Card>}
        </div>
      )}</Async>
    </>
  );
}

export function Conteudos() {
  const [open, setOpen] = useState<number | null>(0);
  return (<><PageTitle title="Conteúdos rápidos" sub="Leituras curtas para o dia a dia no canteiro." /><div className="grid g2">{QUICK_TIPS.map((t, i) => <Card key={t.t}><div className="tip"><div className="n">{i + 1}</div><div><b>{t.t}</b><p className="muted mb0 mt">{t.d}</p></div></div></Card>)}</div><div className="callout info mt2">Conteúdo educativo. Não substitui orientação de profissional de saúde ou de segurança do trabalho.</div></>);
}

export function Pilulas() {
  const [sel, setSel] = useState<any>(null); const [left, setLeft] = useState(0); const [run, setRun] = useState(false);
  useEffect(() => { if (!run) return; const t = setInterval(() => setLeft((l) => { if (l <= 1) { setRun(false); return 0; } return l - 1; }), 1000); return () => clearInterval(t); }, [run]);
  const start = (p: any) => { setSel(p); setLeft(p.min * 60); setRun(false); };
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <>
      <PageTitle title="Pílulas de bem-estar" sub="Pausas guiadas de 1 a 5 minutos. Faça em local seguro." />
      {!sel ? <div className="grid g4">{PILULAS.map((p) => <button key={p.min} className="card pill-card" onClick={() => start(p)} style={{ border: '1px solid var(--line)', font: 'inherit' }}><div className="pill-min">{p.min} min</div><b>{p.titulo}</b><p className="muted small mb0 mt">{p.desc}</p></button>)}</div> : (
        <Card className="fade-in" title={`${sel.titulo} · ${sel.min} min`} actions={<button className="btn sm ghost" onClick={() => { setSel(null); setRun(false); }}>Voltar</button>}>
          <div className="grid g2" style={{ alignItems: 'center' }}>
            <div className="center"><div className="breath" style={{ animationPlayState: run ? 'running' : 'paused' }}>{left === 0 ? 'Pronto!' : mm}</div><div className="row" style={{ justifyContent: 'center' }}>{left === 0 ? <button className="btn" onClick={() => start(sel)}>Repetir</button> : <button className="btn amber" onClick={() => setRun(!run)}>{run ? 'Pausar' : 'Começar'}</button>}</div></div>
            <ol>{sel.passos.map((p: string) => <li key={p} style={{ marginBottom: 8 }}>{p}</li>)}</ol>
          </div>
          <p className="small muted mb0">Se você sentir que precisa de apoio, procure o responsável pela sua equipe ou o canal de apoio da empresa.</p>
        </Card>
      )}
    </>
  );
}

export function WorkerDds() {
  const q = useAsync(() => api.get('/api/dds'), []);
  return (<><PageTitle title="DDS — Diálogo Diário de Segurança" sub="Roteiros usados nas conversas de equipe." /><Async q={q}>{(l: any[]) => l.length === 0 ? <Empty title="Nenhum roteiro disponível" /> : <div className="grid g2">{l.map((d) => <Card key={d.id}><Badge tone="cyan">{d.tema}</Badge><h3 className="mt">{d.titulo}</h3><p><b>Mensagem:</b> {d.mensagem}</p><p><b>Pergunta para a equipe:</b> {d.pergunta}</p><p className="mb0"><b>Orientação:</b> {d.orientacao}</p></Card>)}</div>}</Async></>);
}

export function Ajuda() {
  const q = useAsync(() => api.get('/api/apoio'), []);
  return (
    <>
      <PageTitle title="Preciso de ajuda" sub="Você não precisa passar por isso sozinho(a)." />
      <div className="alert warn"><b>Em caso de risco imediato à sua vida ou à de outra pessoa</b>, procure ajuda presencial agora e ligue para os serviços de emergência (SAMU 192).</div>
      <Card title="Canais de apoio definidos pela empresa"><Async q={q}>{(l: any[]) => <div className="grid" style={{ gap: 10 }}>{l.map((c) => <div className="team" key={c.id}><div><b>{c.nome}</b><div className="muted small">{c.descricao}</div></div><span className="badge cyan"><Icon n="phone" /> {c.contato || '—'}</span></div>)}</div>}</Async></Card>
      <Card className="mt" title="Como pedir ajuda"><ul style={{ margin: 0 }}><li>Avise o responsável pela sua equipe, especialmente antes de atividades de risco.</li><li>Diga o que está pesando no seu dia (ritmo, prazo, falta de material, conflito...).</li><li>Você pode pedir ajuste de tarefa, pausa ou conversa com o SST.</li></ul><p className="small muted mt mb0">Esta plataforma não faz diagnóstico nem avalia aptidão para o trabalho.</p></Card>
    </>
  );
}

export function Historico() {
  const q = useAsync(() => api.get('/api/worker/checkins'), []);
  return (
    <><PageTitle title="Meu histórico" sub="Somente você vê esta lista." /><Async q={q}>{(l: any[]) => l.length === 0 ? <Empty icon="clock" title="Você ainda não fez check-ins" /> : <div className="tablewrap"><table><thead><tr><th>Data</th><th>Como estava</th><th>Fatores</th><th>Observação</th></tr></thead><tbody>{l.map((c) => <tr key={c.id}><td>{fmtDate(c.data)}</td><td><span className={`dot ${c.nivel}`} /> {c.nivel}</td><td>{c.fatores.join(', ') || '—'}</td><td>{c.observacoes || '—'}</td></tr>)}</tbody></table></div>}</Async></>
  );
}
