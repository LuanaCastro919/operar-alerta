import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';

const Ctx = createContext<{ path: string; search: string }>({ path: '/', search: '' });
export function RouterProvider({ children }: { children: ReactNode }) {
  const [loc, setLoc] = useState({ path: location.pathname, search: location.search });
  useEffect(() => {
    const on = () => setLoc({ path: location.pathname, search: location.search });
    window.addEventListener('popstate', on); window.addEventListener('oa:nav', on);
    return () => { window.removeEventListener('popstate', on); window.removeEventListener('oa:nav', on); };
  }, []);
  return <Ctx.Provider value={loc}>{children}</Ctx.Provider>;
}
export function navigate(to: string, replace = false) {
  if (to === location.pathname + location.search) return;
  (replace ? history.replaceState : history.pushState).call(history, {}, '', to);
  window.dispatchEvent(new Event('oa:nav')); window.scrollTo(0, 0);
}
export const useLocation = () => useContext(Ctx);
export const useQuery = () => { const { search } = useLocation(); return new URLSearchParams(search); };
export function Link({ to, children, className, onClick, ...rest }: any) {
  const click = useCallback((e: any) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || rest.target) return;
    e.preventDefault(); onClick?.(e); navigate(to);
  }, [to, onClick]);
  return <a href={to} className={className} onClick={click} {...rest}>{children}</a>;
}
export function NavLink({ to, exact, children, className = '', ...rest }: any) {
  const { path } = useLocation();
  const on = exact ? path === to : path === to || path.startsWith(to + '/');
  return <Link to={to} className={`${className} ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined} {...rest}>{children}</Link>;
}

export function Redirect({ to }: { to: string }) { useEffect(() => { navigate(to, true); }, [to]); return null; }
