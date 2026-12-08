export class ApiError extends Error {
  status: number; campos?: Record<string, string>; data?: any;
  constructor(status: number, message: string, campos?: Record<string, string>, data?: any) { super(message); this.status = status; this.campos = campos; this.data = data; }
}
async function req(method: string, url: string, body?: any): Promise<any> {
  let r: Response;
  try {
    r = await fetch(url, { method, credentials: 'same-origin', headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch { throw new ApiError(0, 'Sem conexão com o servidor. Verifique sua internet e tente novamente.'); }
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json().catch(() => ({})) : null;
  if (!r.ok) {
    if (r.status === 401 && !url.includes('/auth/login')) window.dispatchEvent(new Event('oa:unauthorized'));
    throw new ApiError(r.status, data?.erro || 'Ocorreu um erro inesperado.', data?.campos, data);
  }
  return data;
}
export const api = {
  get: (u: string) => req('GET', u), post: (u: string, b: any = {}) => req('POST', u, b), put: (u: string, b: any = {}) => req('PUT', u, b),
  patch: (u: string, b: any = {}) => req('PATCH', u, b), del: (u: string) => req('DELETE', u),
};
export const qs = (o: Record<string, any>) => { const p = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, String(v)); }); const s = p.toString(); return s ? `?${s}` : ''; };
export const fmtDate = (s?: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');
export const fmtShort = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
export const isoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife' }).format(new Date());
export const addDays = (s: string, n: number) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const STATUS_LABEL: Record<string, string> = { pendente: 'Pendente', em_andamento: 'Em andamento', concluida: 'Concluída', em_reavaliacao: 'Em reavaliação' };
export const RISCO_STATUS: Record<string, string> = { aberto: 'Aberto', em_avaliacao: 'Em avaliação', medida_definida: 'Medida definida', monitorando: 'Monitorando', encerrado: 'Encerrado' };
export const NIVEL_CTRL: Record<number, string> = { 1: 'Nível 1 — Organização do trabalho', 2: 'Nível 2 — Informação e condições do canteiro', 3: 'Nível 3 — Suporte e liderança' };
export const heatClass = (atencao?: number | null, suprimido?: boolean, vazio?: boolean) => (suprimido || vazio || atencao == null ? 'heat-none' : atencao < 30 ? 'heat-ok' : atencao < 42 ? 'heat-mid' : atencao < 52 ? 'heat-hi' : 'heat-crit');
