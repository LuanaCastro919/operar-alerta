import { useState } from 'react';
import { Link, navigate, Redirect } from '../lib/router';
import { Icon } from '../lib/icons';
import { useAuth, homeFor } from '../lib/auth';
import { INFO } from './content';
import { api } from '../lib/api';
import { Async, Card, Badge, Empty, Field, useAsync, useForm, useToast } from '../lib/ui';
import { useMeta } from '../lib/auth';

function CantiHero() {
  const bands = [['Acabamento', '#fcd2d2', 60], ['Instalações', '#ffe0c2', 112], ['Alvenaria', '#fff3cf', 164], ['Estrutura', '#ffe0c2', 216], ['Fundação', '#fff3cf', 268]] as const;
  return (
    <svg viewBox="0 0 440 360" role="img" aria-label="Ilustração de um prédio em construção com fases coloridas por indicador" style={{ width: '100%', maxWidth: 460, justifySelf: 'center' }}>
      <rect x="0" y="318" width="440" height="42" fill="#04122a" opacity=".5" />
      <g stroke="#12b5d6" strokeWidth="3" fill="none"><path d="M360 318V40M340 318V70M360 40H260M360 40l30 20M260 40v26" opacity=".8" /><path d="M360 60h-100" strokeDasharray="4 5" opacity=".6" /></g>
      {bands.map(([n, c, y]) => <g key={n}><rect x="50" y={y} width="250" height="50" rx="6" fill={c} opacity=".95" /><rect x="50" y={y} width="250" height="50" rx="6" fill="none" stroke="#fff" strokeOpacity=".35" /><text x="68" y={y + 31} fontSize="15" fontWeight="700" fill="#071a33">{n}</text>{[0, 1, 2, 3].map((i) => <rect key={i} x={186 + i * 26} y={y + 14} width="16" height="22" rx="3" fill="#071a33" opacity=".15" />)}</g>)}
      <path d="M40 44h270l-12 14H52z" fill="#f5b700" /><path d="M170 20l30 24h-60z" fill="#12b5d6" opacity=".9" />
      <circle cx="400" cy="70" r="22" fill="#f5b700" opacity=".95" /><path d="M400 58v16" stroke="#071a33" strokeWidth="4" strokeLinecap="round" /><circle cx="400" cy="82" r="2.5" fill="#071a33" />
    </svg>
  );
}
export function Home() {
  const { user } = useAuth();
  const go = user ? homeFor(user) : '/entrar';
  const feats: [string, string, string][] = [
    ['checkin', 'Check-in em segundos', 'O trabalhador registra como está e o que afetou o dia, em linguagem simples e sem diagnóstico.'],
    ['map', 'Mapa Psicossocial', 'Obra → fase → frente → equipe → indicadores, sempre coletivos e anonimizados.'],
    ['grid', 'Matriz de Riscos', 'Apoio à avaliação técnica de SST: probabilidade, gravidade, evidências e responsável.'],
    ['list', 'Plano de Ação', 'Medidas em três níveis, com prazo, indicador de eficácia e histórico de status.'],
    ['timeline', 'Diário da Obra', 'Linha do tempo coletiva: o que mudou, o que foi feito e o que melhorou.'],
    ['users', 'Gerador de DDS', 'Roteiros prontos de Diálogo Diário de Segurança, editáveis e imprimíveis.'],
  ];
  return (
    <>
      <section className="hero">
        <div className="container">
          <div>
            <div className="slogan">Identificar. Prevenir. Acompanhar. Agir.</div>
            <h1>Da percepção do trabalhador à prevenção no canteiro.</h1>
            <p className="lead">Uma plataforma que transforma informações sobre as condições de trabalho em indicadores para apoiar a prevenção de riscos psicossociais na construção civil.</p>
            <div className="row mt2">
              <Link to="/projeto" className="btn amber lg">Conheça o projeto</Link>
              <Link to={go} className="btn cyan lg">Acessar plataforma <Icon n="arrow" /></Link>
              <Link to="/mapa-psicossocial" className="btn light lg">Conheça o Mapa Psicossocial</Link>
            </div>
          </div>
          <CantiHero />
        </div>
      </section>

      <section className="section" id="problema">
        <div className="container">
          <div className="eyebrow">O problema</div><h2>Ritmo, prazos e falhas de comunicação também são riscos</h2>
          <p className="intro">Pressão por metas, jornadas longas, retrabalho, conflitos e falta de apoio afetam a atenção e a saúde de quem está no canteiro. Esses fatores costumam aparecer tarde, quando já viraram erro, quase-acidente ou afastamento. A NR-1 passou a exigir que fatores de risco psicossocial relacionados ao trabalho sejam considerados no gerenciamento de riscos ocupacionais.</p>
          <div className="mt"><Link to="/riscos-psicossociais" className="btn ghost">Entenda os riscos psicossociais</Link> <Link to="/nr-1" className="btn ghost">NR-1</Link></div>
        </div>
      </section>

      <section className="section alt" id="como-funciona">
        <div className="container">
          <div className="eyebrow">Como funciona</div><h2>Um ciclo, não um formulário</h2>
          <div className="cycle mt">
            {[['IDENTIFICAR', 'Check-in coletivo'], ['ANALISAR', 'Mapa e matriz de riscos'], ['INTERVIR', 'Plano de ação'], ['ACOMPANHAR', 'Diário e indicadores'], ['REAVALIAR', 'Eficácia das medidas']].map(([a, b], i) => <div className="step" key={a}><span className="n">{i + 1}</span><b>{a}</b><span>{b}</span></div>)}
          </div>
          <div className="grid g3 mt2">{feats.map(([ic, t, d]) => <div className="feature" key={t}><div className="ic"><Icon n={ic} /></div><h3>{t}</h3><p className="muted mb0">{d}</p></div>)}</div>
        </div>
      </section>

      <section className="section" id="mapa">
        <div className="container grid g2" style={{ alignItems: 'center', gap: 40 }}>
          <div>
            <div className="eyebrow">Mapa Psicossocial</div><h2>Onde, na obra, está o problema?</h2>
            <p className="muted">Em vez de uma média geral, o mapa mostra fase, frente e equipe, e relaciona cada indicador às ações preventivas. Grupos pequenos são ocultados para proteger o anonimato.</p>
            <Link to="/mapa-psicossocial" className="btn">Conhecer o mapa <Icon n="arrow" /></Link>
          </div>
          <Card title="Exemplo ilustrativo — Residencial Boa Vista">
            <div className="demo-banner" style={{ fontSize: '.72rem' }}>DADOS DEMONSTRATIVOS — NÃO REPRESENTAM UMA OBRA REAL.</div>
            <table><tbody>{[['Fundação', 'Ritmo intenso e fadiga'], ['Estrutura', 'Pressão por prazo e sobrecarga'], ['Alvenaria', 'Falhas de comunicação'], ['Instalações', 'Conflitos entre equipes'], ['Acabamento', 'Retrabalho e sobrecarga']].map(([a, b]) => <tr key={a}><td><b>{a}</b></td><td>{b}</td></tr>)}</tbody></table>
          </Card>
        </div>
      </section>

      <section className="section alt" id="beneficios">
        <div className="container">
          <div className="eyebrow">Benefícios</div><h2>Para quem trabalha e para quem gerencia</h2>
          <div className="grid g3 mt">
            <Card title="Trabalhadores"><p className="muted mb0">Canal rápido e simples para sinalizar o dia, com conteúdos de pausa e orientação para procurar apoio. Sem diagnóstico, sem exposição individual.</p></Card>
            <Card title="SST, SESMT e CIPA"><p className="muted mb0">Indicadores por fase e frente, matriz de riscos, plano de ação com status e diário. Menos achismo, mais evidência para priorizar.</p></Card>
            <Card title="Gestão"><p className="muted mb0">Comparação entre obras, tendências, pendências e evolução das medidas, com relatórios em PDF e CSV.</p></Card>
          </div>
        </div>
      </section>

      <section className="section" id="biblioteca">
        <div className="container grid g2" style={{ alignItems: 'center', gap: 40 }}>
          <div><div className="eyebrow">Biblioteca e cartilha</div><h2>Conteúdo técnico para consulta</h2><p className="muted">NR-1, GRO/PGR, riscos psicossociais, saúde mental, DDS e a Cartilha Técnica que fundamenta a plataforma.</p><div className="row"><Link to="/biblioteca" className="btn ghost">Abrir biblioteca</Link><Link to="/cartilha" className="btn">Ver a cartilha</Link></div></div>
          <Card className="flat"><b>Sobre dados e estatísticas</b><p className="muted small mb0 mt">Esta plataforma não exibe estatísticas nacionais sem fonte. Qualquer número publicado aqui deve trazer fonte, ano e contexto. Os dados de demonstração são identificados como fictícios.</p></Card>
        </div>
      </section>

      <section className="section" style={{ background: 'linear-gradient(160deg,var(--navy-950),var(--navy-800))', color: '#fff' }}>
        <div className="container center"><h2 style={{ color: '#fff' }}>Identificar. Prevenir. Acompanhar. Agir.</h2><p style={{ color: '#c8dbf3' }}>Acesse a plataforma com uma conta demonstrativa e percorra o ciclo completo.</p><Link to={go} className="btn amber lg">Acessar plataforma <Icon n="arrow" /></Link></div>
      </section>
    </>
  );
}

export function InfoPage({ slug }: { slug: string }) {
  const d = INFO[slug];
  return (
    <>
      <div className="page-hero"><div className="container"><h1>{d.titulo}</h1><p>{d.lead}</p></div></div>
      <div className="container section" style={{ paddingTop: 40 }}>
        <div className="prose">
          {d.secoes.map((s) => <section key={s.h}><h2>{s.h}</h2>{s.p?.map((p, i) => <p key={i}>{p}</p>)}{s.list && <ul>{s.list.map((l) => <li key={l}>{l}</li>)}</ul>}{s.callout && <div className="callout">{s.callout}</div>}</section>)}
          {slug === 'mapa-psicossocial' && <div className="row mt2"><Link to="/entrar" className="btn">Ver o mapa na plataforma <Icon n="arrow" /></Link></div>}
        </div>
      </div>
    </>
  );
}

export function Login() {
  const { login, user } = useAuth(); const { form, set, busy, formError, errors, submit } = useForm({ email: '', senha: '' });
  const toast = useToast();
  if (user) return <Redirect to={homeFor(user)} />;
  const demos: [string, string][] = [['trabalhador', 'Trabalhador'], ['tecnico', 'Técnico de Segurança'], ['sst', 'SST/SESMT'], ['cipa', 'CIPA'], ['gestor', 'Gestor'], ['admin', 'Administrador']];
  const go = async () => { const u = await submit(() => login(form.email, form.senha)); if (u) { toast(`Bem-vindo(a), ${u.nome.split(' ')[0]}!`); navigate(homeFor(u)); } };
  return (
    <div className="login-wrap">
      <div className="login-side"><h2>Identificar. Prevenir. Acompanhar. Agir.</h2><p>Entre para registrar seu check-in ou acompanhar os indicadores preventivos da obra.</p><p className="small" style={{ opacity: .8 }}>Seus dados individuais nunca são exibidos à gestão: apenas indicadores coletivos e anonimizados.</p></div>
      <div className="login-form">
        <div className="card">
          <h2>Acessar plataforma</h2>
          {formError && <div className="alert err" role="alert">{formError}</div>}
          <div onKeyDown={(e) => e.key === 'Enter' && go()}>
            <Field label="E-mail" id="email" error={errors.email}><input id="email" type="email" autoComplete="username" value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
            <Field label="Senha" id="senha" error={errors.senha}><input id="senha" type="password" autoComplete="current-password" value={form.senha} onChange={(e) => set('senha', e.target.value)} /></Field>
          </div>
          <button className="btn block" disabled={busy} onClick={go}>{busy ? <span className="spinner" style={{ width: 16, height: 16 }} /> : <Icon n="lock" />} Entrar</button>
          <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '20px 0 12px' }} />
          <b className="small">Contas demonstrativas</b> <span className="muted small">(clique para preencher)</span>
          <div className="demo-accts">{demos.map(([r, l]) => <button key={r} type="button" onClick={() => { set('email', `${r}@operaralerta.demo`); set('senha', 'Demo@2026'); }}><span>{l}</span><span className="muted">{r}@operaralerta.demo</span></button>)}</div>
          <p className="muted small mt">Senha de todas as contas demo: <code>Demo@2026</code>. Dados fictícios.</p>
        </div>
      </div>
    </div>
  );
}

// ---- Biblioteca (pública e interna)
export function Biblioteca({ inApp = false }: { inApp?: boolean }) {
  const meta = useMeta(); const [cat, setCat] = useState(''); const [q, setQ] = useState(''); const [open, setOpen] = useState<number | null>(null);
  const res = useAsync(() => api.get(`/api/public/biblioteca${cat || q ? `?${new URLSearchParams({ ...(cat && { categoria: cat }), ...(q && { q }) })}` : ''}`), [cat, q]);
  return (
    <>
      {!inApp && <div className="page-hero"><div className="container"><h1>Biblioteca</h1><p>NR-1, GRO/PGR, riscos psicossociais, saúde mental, construção civil, SST, CIPA, SESMT, DDS e materiais educativos.</p></div></div>}
      <div className={inApp ? '' : 'container section'} style={inApp ? undefined : { paddingTop: 32 }}>
        <div className="row no-print" style={{ marginBottom: 14 }}>
          <div className="field grow" style={{ margin: 0, minWidth: 220 }}><input className="input" placeholder="Buscar na biblioteca…" aria-label="Buscar" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        <div className="row" style={{ gap: 8, marginBottom: 18 }}><button className={`chip ${cat === '' ? 'on' : ''}`} onClick={() => setCat('')}>Todas</button>{meta.categoriasBiblioteca.map((c: string) => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}</div>
        <Async q={res}>{(items: any[]) => items.length === 0 ? <Empty title="Nenhum material encontrado">Tente outra categoria ou termo de busca.</Empty> : (
          <div className="grid g2">{items.map((i) => (
            <Card key={i.id}><Badge tone="cyan">{i.categoria}</Badge><h3 className="mt">{i.titulo}</h3><p className="muted">{i.descricao}</p>
              {open === i.id && <div className="fade-in"><p>{i.conteudo}</p>{i.fonte && <p className="small muted">Fonte: {i.fonte}</p>}{i.url && <a href={i.url} className="btn sm ghost" target="_blank" rel="noreferrer">Abrir material</a>}</div>}
              <button className="btn sm ghost" onClick={() => setOpen(open === i.id ? null : i.id)} aria-expanded={open === i.id}>{open === i.id ? 'Recolher' : 'Ler resumo'}</button>
            </Card>))}</div>)}</Async>
        <div className="callout info mt2">Materiais educativos: não substituem o texto oficial vigente das normas nem a avaliação de profissional habilitado.</div>
      </div>
    </>
  );
}

// ---- Cartilha digital
export function Cartilha({ inApp = false }: { inApp?: boolean }) {
  const mats = useAsync(() => api.get('/api/public/materiais'), []);
  const niveis = [['Nível 1 — Organização do trabalho', 'Ritmo, jornada, pausas, metas e dimensionamento da equipe. É a medida de maior prioridade porque atua na origem do problema.'], ['Nível 2 — Informação e condições do canteiro', 'Instruções simples, sinalização, comunicação de mudanças, DDS participativo e condições físicas que reduzem a pressa.'], ['Nível 3 — Suporte e liderança', 'Capacitação de lideranças, canais seguros de comunicação, acolhimento e enfrentamento do assédio.']];
  return (
    <>
      {!inApp && <div className="page-hero"><div className="container"><h1>Cartilha digital</h1><p>OPERAR ALERTA — Cartilha Técnica: NR-1, Riscos Psicossociais e Saúde Mental na Construção Civil.</p></div></div>}
      <div className={inApp ? '' : 'container section'} style={inApp ? undefined : { paddingTop: 32 }}>
        <div className="grid g-aside">
          <div>
            <Card title="Sobre a cartilha"><p>Material técnico e educativo que fundamenta o OPERAR ALERTA. Reúne o contexto da NR-1, os riscos psicossociais no canteiro, a lógica de prevenção antecipatória, os níveis de medidas de controle, o DDS, o painel de monitoramento e instrumentos de campo (ficha de observação e checklist rápido).</p><p className="muted mb0 small">Projeto Integrador I do Curso Técnico em Segurança do Trabalho (Turma B), Escola Técnica Estadual Professor Agamenon Magalhães, sob orientação do Prof. M.Sc Bruno Almeida.</p></Card>
            <div className="mt"><Card title="Medidas de controle em três níveis"><div className="grid" style={{ gap: 12 }}>{niveis.map(([t, d], i) => <div className="tip" key={t}><div className="n">{i + 1}</div><div><b>{t}</b><div className="muted small">{d}</div></div></div>)}</div></Card></div>
            <div className="mt"><Card title="Principais conteúdos"><ul style={{ margin: 0, paddingLeft: '1.2em' }}>{['NR-1 e a inclusão dos fatores psicossociais no GRO', 'Riscos psicossociais: o que são e exemplos no canteiro', 'Prevenção antecipatória: da pressão por produtividade ao acidente', 'Matriz: falha organizacional → risco → sinal → medida', 'Painel de monitoramento do SESMT e papel da CIPA', 'DDS participativo e roteiros de 5 a 10 minutos', 'Ficha de observação e checklist rápido'].map((x) => <li key={x}>{x}</li>)}</ul></Card></div>
          </div>
          <div>
            <Card title="Download">
              <Async q={mats}>{(m: any[]) => m.length ? <div className="grid" style={{ gap: 8 }}>{m.map((f) => <a key={f.nome} className="btn ghost" href={f.url} target="_blank" rel="noreferrer"><Icon n="download" /> {f.nome} <span className="muted small">({Math.round(f.tamanho / 1024)} KB)</span></a>)}</div> : <div className="alert info mb0">O PDF da cartilha ainda não foi publicado. Para disponibilizá-lo, copie o arquivo para a pasta <code>materiais/</code> do projeto: ele aparece aqui automaticamente.</div>}</Async>
            </Card>
            <div className="mt"><Card title="Materiais complementares"><p className="muted small mb0">Fichas, checklists e apresentações também podem ser colocados na pasta <code>materiais/</code> (PDF, DOCX, PPTX, XLSX ou ZIP).</p></Card></div>
          </div>
        </div>
      </div>
    </>
  );
}
