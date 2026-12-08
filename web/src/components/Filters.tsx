import { api, qs, addDays, isoToday } from '../lib/api';
import { useAsync } from '../lib/ui';

export function useObras() { return useAsync(() => api.get('/api/obras'), []); }
export function useArvore(obra: any) { return useAsync(() => (/^\d+$/.test(String(obra)) ? api.get(`/api/obras/${obra}/arvore`) : Promise.resolve(null)), [obra]); }
export const defaultPeriod = (weeks = 8) => ({ from: addDays(isoToday(), -7 * weeks + 1), to: isoToday() });

export function FilterBar({ f, setF, obras, arvore, showFase = true, requireObra = false }: any) {
  const list = obras || [];
  const hasReal = list.some((o: any) => !o.demo); const hasDemo = list.some((o: any) => o.demo);
  const fases = arvore?.fases || []; const frentes = fases.find((x: any) => String(x.id) === String(f.fase))?.frentes || [];
  const upd = (k: string, v: any) => setF({ ...f, [k]: v, ...(k === 'obra' ? { fase: '', frente: '', equipe: '' } : {}), ...(k === 'fase' ? { frente: '', equipe: '' } : {}) });
  const preset = (w: number) => setF({ ...f, ...defaultPeriod(w) });
  return (
    <div className="card flat no-print" style={{ marginBottom: 18 }}>
      <div className="filters">
        <div className="field"><label htmlFor="f-obra">Obra</label>
          <select id="f-obra" value={f.obra ?? ''} onChange={(e) => upd('obra', e.target.value)}>
            {!requireObra && hasDemo && <option value="all-demo">Todas (demonstrativas)</option>}
            {!requireObra && hasReal && <option value="all-real">Todas (reais)</option>}
            {list.map((o: any) => <option key={o.id} value={o.id}>{o.nome}{o.demo ? ' [DEMO]' : ''}</option>)}
          </select></div>
        <div className="field"><label htmlFor="f-from">De</label><input id="f-from" type="date" value={f.from} max={f.to} onChange={(e) => upd('from', e.target.value)} /></div>
        <div className="field"><label htmlFor="f-to">Até</label><input id="f-to" type="date" value={f.to} min={f.from} onChange={(e) => upd('to', e.target.value)} /></div>
        <div className="row" style={{ gap: 6 }}>{[4, 8, 12].map((w) => <button key={w} className="chip" onClick={() => preset(w)}>{w} sem.</button>)}</div>
        {showFase && <>
          <div className="field"><label htmlFor="f-fase">Fase</label><select id="f-fase" disabled={!arvore} value={f.fase ?? ''} onChange={(e) => upd('fase', e.target.value)}><option value="">Todas</option>{fases.map((x: any) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></div>
          <div className="field"><label htmlFor="f-frente">Frente</label><select id="f-frente" disabled={!f.fase} value={f.frente ?? ''} onChange={(e) => upd('frente', e.target.value)}><option value="">Todas</option>{frentes.map((x: any) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></div>
        </>}
      </div>
    </div>
  );
}
export { qs };
