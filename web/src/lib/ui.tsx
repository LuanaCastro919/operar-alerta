import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { Icon } from './icons';
import { ApiError } from './api';

// ---- Toasts
const ToastCtx = createContext<(m: string, t?: 'ok' | 'err') => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; m: string; t: string }[]>([]);
  const push = useCallback((m: string, t: 'ok' | 'err' = 'ok') => { const id = Math.random(); setItems((s) => [...s, { id, m, t }]); setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4200); }, []);
  return <ToastCtx.Provider value={push}>{children}<div className="toasts" role="status" aria-live="polite">{items.map((i) => <div key={i.id} className={`toast ${i.t}`}>{i.m}</div>)}</div></ToastCtx.Provider>;
}

// ---- Dados assíncronos
export function useAsync<T>(fn: () => Promise<T>, deps: any[]) {
  const [state, set] = useState<{ data: T | null; error: ApiError | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0); const seq = useRef(0);
  useEffect(() => {
    const my = ++seq.current; set((s) => ({ ...s, loading: true, error: null }));
    fn().then((d) => { if (my === seq.current) set({ data: d, error: null, loading: false }); }).catch((e) => { if (my === seq.current) set({ data: null, error: e, loading: false }); });
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((x) => x + 1) };
}
export function Loading({ text = 'Carregando…' }: { text?: string }) { return <div className="loading" role="status"><span className="spinner" /> {text}</div>; }
export function ErrorBox({ error, onRetry }: { error: any; onRetry?: () => void }) {
  return <div className="alert err" role="alert"><b>Não foi possível carregar.</b> {error?.message}{onRetry && <> <button className="btn sm ghost" onClick={onRetry} style={{ marginLeft: 8 }}>Tentar de novo</button></>}</div>;
}
export function Async({ q, children }: { q: any; children: (d: any) => ReactNode }) {
  if (q.loading && !q.data) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} onRetry={q.reload} />;
  return <>{q.data && children(q.data)}</>;
}
export function Empty({ icon = 'search', title, children }: { icon?: string; title: string; children?: ReactNode }) {
  return <div className="empty"><Icon n={icon} /><div><b>{title}</b></div>{children && <div className="small">{children}</div>}</div>;
}

// ---- Layout básico
export function Card({ title, actions, children, className = '', ...r }: any) {
  return <section className={`card ${className}`} {...r}>{(title || actions) && <div className="card-head">{title && <h3>{title}</h3>}{actions}</div>}{children}</section>;
}
export function PageTitle({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return <div className="page-title"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{actions && <div className="row no-print">{actions}</div>}</div>;
}
export function DemoBanner({ show = true }: { show?: boolean }) {
  return show ? <div className="demo-banner" role="note"><Icon n="alert" /> DADOS DEMONSTRATIVOS — NÃO REPRESENTAM UMA OBRA REAL.</div> : null;
}
export function Kpi({ v, l, tone = '' }: { v: any; l: string; tone?: string }) { return <div className={`card kpi ${tone}`}><div className="v">{v}</div><div className="l">{l}</div></div>; }
export function Badge({ children, tone = '' }: any) { return <span className={`badge ${tone}`}>{children}</span>; }
export const nivelTone = (n: string) => ({ Baixo: 'ok', Moderado: 'warn', Alto: 'bad', Crítico: 'navy' } as any)[n] || '';
export function Suppressed({ k }: { k?: number }) { return <span className="suppressed"><Icon n="eyeoff" /> Oculto: menos de {k ?? 5} respondentes (anonimato)</span>; }

// ---- Formulários
export function Field({ label, error, hint, children, id }: any) {
  return <div className={`field ${error ? 'has-err' : ''}`}><label htmlFor={id}>{label}</label>{children}{hint && !error && <span className="hint">{hint}</span>}{error && <span className="err" role="alert">{error}</span>}</div>;
}
export function Input({ label, name, form, set, errors, type = 'text', hint, ...r }: any) {
  return <Field label={label} error={errors?.[name]} hint={hint} id={name}><input id={name} type={type} value={form[name] ?? ''} onChange={(e) => set(name, e.target.value)} {...r} /></Field>;
}
export function Textarea({ label, name, form, set, errors, hint, ...r }: any) {
  return <Field label={label} error={errors?.[name]} hint={hint} id={name}><textarea id={name} value={form[name] ?? ''} onChange={(e) => set(name, e.target.value)} {...r} /></Field>;
}
export function Select({ label, name, form, set, errors, options, placeholder, hint, numeric, ...r }: any) {
  return (
    <Field label={label} error={errors?.[name]} hint={hint} id={name}>
      <select id={name} value={form[name] ?? ''} onChange={(e) => set(name, e.target.value === '' ? '' : numeric ? Number(e.target.value) : e.target.value)} {...r}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o: any) => { const v = typeof o === 'object' ? o.value : o; const l = typeof o === 'object' ? o.label : o; return <option key={v} value={v}>{l}</option>; })}
      </select>
    </Field>
  );
}
export function useForm(initial: any) {
  const [form, setForm] = useState(initial); const [errors, setErrors] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false); const [formError, setFormError] = useState('');
  const set = (k: string, v: any) => { setForm((f: any) => ({ ...f, [k]: v })); setErrors((e) => { if (!e[k]) return e; const n = { ...e }; delete n[k]; return n; }); };
  const submit = async (fn: () => Promise<any>) => {
    if (busy) return; setBusy(true); setFormError(''); setErrors({});
    try { return await fn(); } catch (e: any) { if (e instanceof ApiError) { setErrors(e.campos || {}); setFormError(e.message); } else setFormError('Erro inesperado.'); return undefined; } finally { setBusy(false); }
  };
  return { form, set, setForm, errors, busy, formError, submit };
}
export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; }; }, []);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-h"><h3>{title}</h3><button className="iconbtn" onClick={onClose} aria-label="Fechar"><Icon n="x" /></button></div>
        <div className="modal-b">{children}</div>{footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}
export function Confirm({ text, onYes, onNo, yes = 'Excluir' }: any) {
  return <Modal title="Confirmar" onClose={onNo} footer={<><button className="btn ghost" onClick={onNo}>Cancelar</button><button className="btn danger" onClick={onYes}>{yes}</button></>}><p>{text}</p></Modal>;
}
export function Tabs({ tabs, value, onChange }: { tabs: [string, string][]; value: string; onChange: (v: string) => void }) {
  return <div className="tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}</div>;
}
export const SemaforoDot = ({ n }: { n: string }) => <span className={`dot ${n}`} />;
