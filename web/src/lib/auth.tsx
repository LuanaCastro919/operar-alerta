import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { api } from './api';
import { navigate } from './router';

export type Me = { id: number; nome: string; email: string; role: string; roleLabel: string; funcao?: string; obra_id?: number | null; demo: boolean; can: string[]; contexto?: any };
const AuthCtx = createContext<any>(null);
const MetaCtx = createContext<any>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null); const [loading, setLoading] = useState(true); const [meta, setMeta] = useState<any>(null);
  useEffect(() => {
    api.get('/api/meta').then(setMeta).catch(() => {});
    api.get('/api/session').then((r: any) => setUser(r.user)).catch(() => setUser(null)).finally(() => setLoading(false));
    const un = () => { setUser(null); };
    window.addEventListener('oa:unauthorized', un); return () => window.removeEventListener('oa:unauthorized', un);
  }, []);
  const login = useCallback(async (email: string, senha: string) => { const u = await api.post('/api/auth/login', { email, senha }); setUser(u); return u; }, []);
  const logout = useCallback(async () => { try { await api.post('/api/auth/logout'); } catch {} setUser(null); navigate('/'); }, []);
  const can = useCallback((c: string) => !!user?.can.includes(c), [user]);
  return <MetaCtx.Provider value={meta}><AuthCtx.Provider value={{ user, loading, login, logout, can, setUser }}>{children}</AuthCtx.Provider></MetaCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);
export const useMeta = () => useContext(MetaCtx) || { fatores: [], motivos: [], niveisControle: {}, temasDds: [], categoriasBiblioteca: [], roles: {}, minGrupo: 5 };
export const homeFor = (u: Me) => (u.role === 'trabalhador' ? '/trabalhador' : '/app');
