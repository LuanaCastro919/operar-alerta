import { ReactNode } from 'react';
import { useLocation, Redirect, Link } from './lib/router';
import { useAuth, homeFor } from './lib/auth';
import { Loading } from './lib/ui';
import { PublicLayout, AppShell } from './components/Layouts';
import { Home, InfoPage, Login, Biblioteca, Cartilha } from './pages/Public';
import * as W from './pages/Worker';
import * as S from './pages/Staff';
import * as M from './pages/Manage';
import { INFO } from './pages/content';

type R = { comp: () => ReactNode; area: 'pub' | 'worker' | 'staff'; cap?: string; bare?: boolean };
const routes: Record<string, R> = {
  '/': { comp: () => <Home />, area: 'pub' }, '/entrar': { comp: () => <Login />, area: 'pub' },
  '/cartilha': { comp: () => <Cartilha />, area: 'pub' }, '/biblioteca': { comp: () => <Biblioteca />, area: 'pub' },
  ...Object.fromEntries(Object.keys(INFO).map((k) => [`/${k}`, { comp: () => <InfoPage slug={k} />, area: 'pub' } as R])),
  '/trabalhador': { comp: () => <W.WorkerHome />, area: 'worker' }, '/trabalhador/checkin': { comp: () => <W.Checkin />, area: 'worker' },
  '/trabalhador/conteudos': { comp: () => <W.Conteudos />, area: 'worker' }, '/trabalhador/pilulas': { comp: () => <W.Pilulas />, area: 'worker' },
  '/trabalhador/dds': { comp: () => <W.WorkerDds />, area: 'worker' }, '/trabalhador/cartilha': { comp: () => <><W.WTitle t="Cartilha" /><Cartilha inApp /></>, area: 'worker' },
  '/trabalhador/ajuda': { comp: () => <W.Ajuda />, area: 'worker' }, '/trabalhador/historico': { comp: () => <W.Historico />, area: 'worker' },
  '/app': { comp: () => <S.Dashboard />, area: 'staff', cap: 'analytics.view' }, '/app/mapa': { comp: () => <S.Mapa />, area: 'staff', cap: 'analytics.view' },
  '/app/minha-obra': { comp: () => <M.MinhaObra />, area: 'staff', cap: 'registry.view' }, '/app/matriz': { comp: () => <M.Matriz />, area: 'staff', cap: 'risks.view' },
  '/app/plano': { comp: () => <M.Plano />, area: 'staff', cap: 'actions.view' }, '/app/diario': { comp: () => <M.Diario />, area: 'staff', cap: 'diary.view' },
  '/app/dds': { comp: () => <M.DdsGerador />, area: 'staff' }, '/app/biblioteca': { comp: () => <><S.STitle t="Biblioteca" /><Biblioteca inApp /></>, area: 'staff' },
  '/app/cartilha': { comp: () => <><S.STitle t="Cartilha digital" /><Cartilha inApp /></>, area: 'staff' },
  '/app/gestor': { comp: () => <S.Gestor />, area: 'staff', cap: 'manager.view' }, '/app/relatorios': { comp: () => <S.Relatorios />, area: 'staff', cap: 'reports.view' },
  '/app/usuarios': { comp: () => <M.Usuarios />, area: 'staff', cap: 'users.manage' },
};
function NotFound() { return <div className="container section center"><h1>Página não encontrada</h1><p className="muted">O endereço não existe ou foi movido.</p><Link to="/" className="btn">Ir para o início</Link></div>; }
function Denied({ home }: { home: string }) { return <div className="card center" style={{ maxWidth: 520, margin: '40px auto' }}><h2>Acesso não autorizado</h2><p className="muted">Seu perfil não tem permissão para acessar esta área.</p><Link to={home} className="btn">Voltar à minha área</Link></div>; }

export default function App() {
  const { path } = useLocation(); const { user, loading, can } = useAuth();
  const key = path.length > 1 ? path.replace(/\/$/, '') : path; const r = routes[key];
  if (loading) return <Loading text="Carregando OPERAR ALERTA…" />;
  if (!r) return <PublicLayout><NotFound /></PublicLayout>;
  if (r.area === 'pub') return <PublicLayout>{r.comp()}</PublicLayout>;
  if (!user) return <Redirect to="/entrar" />;
  const home = homeFor(user);
  if ((r.area === 'worker') !== (user.role === 'trabalhador')) return <Redirect to={home} />; // trabalhador nunca entra em /app
  if (r.cap && !can(r.cap)) return <AppShell worker={r.area === 'worker'}><Denied home={home} /></AppShell>;
  return <AppShell worker={r.area === 'worker'}>{r.comp()}</AppShell>;
}
