import { ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, navigate } from '../lib/router';
import { Icon } from '../lib/icons';
import { Logo } from './Logo';
import { useAuth, homeFor } from '../lib/auth';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth(); const [open, setOpen] = useState(false); const { path } = useLocation();
  useEffect(() => setOpen(false), [path]);
  const links: [string, string][] = [['/projeto', 'Projeto'], ['/como-funciona', 'Como funciona'], ['/mapa-psicossocial', 'Mapa Psicossocial'], ['/cartilha', 'Cartilha'], ['/biblioteca', 'Biblioteca']];
  return (
    <>
      <header className="pub-head">
        <div className="container">
          <Link to="/" aria-label="OPERAR ALERTA — início"><Logo /></Link>
          <nav className={`pub-nav ${open ? 'open' : ''}`} aria-label="Principal">
            {links.map(([t, l]) => <NavLink key={t} to={t}>{l}</NavLink>)}
            {user ? <Link to={homeFor(user)} className="btn amber sm" style={{ marginLeft: 8 }}>Minha área <Icon n="arrow" /></Link> : <Link to="/entrar" className="btn amber sm" style={{ marginLeft: 8 }}>Acessar plataforma <Icon n="arrow" /></Link>}
          </nav>
          <button className="menu-btn" onClick={() => setOpen(!open)} aria-label="Abrir menu" aria-expanded={open}><Icon n={open ? 'x' : 'menu'} size={26} /></button>
        </div>
      </header>
      <main>{children}</main>
      <footer className="pub-foot">
        <div className="container">
          <div className="grid g4">
            <div><Logo sub={false} /><p className="small mt">Da percepção do trabalhador à prevenção no canteiro.</p></div>
            <div><h4>Conheça</h4><Link to="/projeto">O que é o OPERAR ALERTA</Link><Link to="/como-funciona">Como funciona</Link><Link to="/mapa-psicossocial">Mapa Psicossocial</Link></div>
            <div><h4>Conteúdo</h4><Link to="/riscos-psicossociais">Riscos psicossociais</Link><Link to="/nr-1">NR-1</Link><Link to="/gro-pgr">GRO/PGR</Link><Link to="/saude-e-seguranca">Saúde e segurança</Link></div>
            <div><h4>Plataforma</h4><Link to="/cartilha">Cartilha digital</Link><Link to="/biblioteca">Biblioteca</Link><Link to="/privacidade">Privacidade</Link><Link to="/entrar">Acessar</Link></div>
          </div>
          <p className="small mt2" style={{ borderTop: '1px solid rgba(255,255,255,.1)', paddingTop: 16 }}>Projeto acadêmico. Ferramenta de apoio à gestão preventiva: não diagnostica, não avalia aptidão e não substitui a avaliação técnica de SST. Dados exibidos em modo demonstrativo não representam uma obra real.</p>
        </div>
      </footer>
    </>
  );
}

type Item = { to: string; label: string; icon: string; exact?: boolean; cap?: string; sec?: string };
const WORKER: Item[] = [
  { to: '/trabalhador', label: 'Início', icon: 'home', exact: true }, { to: '/trabalhador/checkin', label: 'Check-in', icon: 'checkin' },
  { to: '/trabalhador/conteudos', label: 'Conteúdos rápidos', icon: 'bulb' }, { to: '/trabalhador/pilulas', label: 'Pílulas de bem-estar', icon: 'heart' },
  { to: '/trabalhador/dds', label: 'DDS', icon: 'users' }, { to: '/trabalhador/cartilha', label: 'Cartilha', icon: 'book' }, { to: '/trabalhador/ajuda', label: 'Preciso de ajuda', icon: 'help' },
];
const STAFF: Item[] = [
  { to: '/app', label: 'Dashboard SST', icon: 'chart', exact: true, cap: 'analytics.view', sec: 'Análise' },
  { to: '/app/mapa', label: 'Mapa Psicossocial', icon: 'map', cap: 'analytics.view' },
  { to: '/app/gestor', label: 'Painel do gestor', icon: 'trend', cap: 'manager.view' },
  { to: '/app/relatorios', label: 'Relatórios', icon: 'file', cap: 'reports.view' },
  { to: '/app/minha-obra', label: 'Minha Obra', icon: 'building', cap: 'registry.view', sec: 'Gestão preventiva' },
  { to: '/app/matriz', label: 'Matriz de Riscos', icon: 'grid', cap: 'risks.view' },
  { to: '/app/plano', label: 'Plano de Ação', icon: 'list', cap: 'actions.view' },
  { to: '/app/diario', label: 'Diário Psicossocial', icon: 'timeline', cap: 'diary.view' },
  { to: '/app/dds', label: 'Gerador de DDS', icon: 'users', sec: 'Conteúdo' },
  { to: '/app/biblioteca', label: 'Biblioteca', icon: 'book' }, { to: '/app/cartilha', label: 'Cartilha', icon: 'file' },
  { to: '/app/usuarios', label: 'Usuários e privacidade', icon: 'settings', cap: 'users.manage', sec: 'Administração' },
];
export function AppShell({ children, worker }: { children: ReactNode; worker?: boolean }) {
  const { user, logout, can } = useAuth(); const [open, setOpen] = useState(false); const { path } = useLocation();
  useEffect(() => setOpen(false), [path]);
  const items = (worker ? WORKER : STAFF).filter((i) => !i.cap || can(i.cap));
  let lastSec = '';
  return (
    <div className="shell">
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`side ${open ? 'open' : ''}`} aria-label="Menu lateral">
        <div className="brand"><Link to="/"><Logo /></Link></div>
        {items.map((i) => { const sec = i.sec && i.sec !== lastSec ? i.sec : null; if (i.sec) lastSec = i.sec; return <div key={i.to}>{sec && <div className="sec">{sec}</div>}<NavLink to={i.to} exact={i.exact} className="nav"><Icon n={i.icon} />{i.label}</NavLink></div>; })}
        <div className="me"><b>{user.nome}</b><span>{user.roleLabel}</span><div className="row mt" style={{ gap: 8 }}><Link to="/privacidade" className="small" style={{ color: '#9fb3cf' }}>Privacidade</Link><button className="btn sm light" onClick={logout}><Icon n="logout" /> Sair</button></div></div>
      </aside>
      <div className="main">
        <div className="topbar no-print">
          <button className="iconbtn burger" onClick={() => setOpen(true)} aria-label="Abrir menu"><Icon n="menu" size={24} /></button>
          <span className="muted small grow">{worker ? 'Área do trabalhador' : 'Área administrativa e de gestão'} · {user.roleLabel}</span>
          <span className="row" style={{ gap: 8 }}>{user.demo && <span className="demo-tag" title="Conta demonstrativa">DEMO</span>}<span className="small"><b>{user.nome}</b></span></span>
        </div>
        <div className="content fade-in" key={path}>{children}</div>
      </div>
      {worker && <Link to="/trabalhador/ajuda" className="help-fab no-print"><Icon n="help" /> Preciso de ajuda</Link>}
    </div>
  );
}
