import { fmtShort } from './api';
export const COLORS = { verde: '#1f9d62', amarelo: '#f2b705', vermelho: '#d64545', blue: '#1456a8', cyan: '#12b5d6', navy: '#0b2a4f', amber: '#f5b700', gray: '#9fb0c6' };
export const SERIES = ['#1456a8', '#12b5d6', '#f2b705', '#d64545', '#6b4fbb', '#1f9d62'];

export function Donut({ data, size = 170, center }: { data: { label: string; value: number; color: string }[]; size?: number; center?: [string, string] }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1; const r = 62, c = 2 * Math.PI * r; let off = 0;
  return (
    <div className="row" style={{ gap: 18 }}>
      <svg className="chart" width={size} height={size} viewBox="0 0 160 160" role="img" aria-label={data.map((d) => `${d.label}: ${d.value}`).join(', ')}>
        <circle cx="80" cy="80" r={r} fill="none" stroke="#eaeff6" strokeWidth="20" />
        {data.map((d) => { const len = (d.value / total) * c; const el = <circle key={d.label} cx="80" cy="80" r={r} fill="none" stroke={d.color} strokeWidth="20" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform="rotate(-90 80 80)"><title>{d.label}: {d.value}</title></circle>; off += len; return el; })}
        {center && <><text x="80" y="78" textAnchor="middle" fontSize="24" fontWeight="800" fill="#071a33">{center[0]}</text><text x="80" y="96" textAnchor="middle" fontSize="9.5" fill="#5b6b82">{center[1]}</text></>}
      </svg>
      <div className="legend" style={{ flexDirection: 'column', gap: 6, marginTop: 0 }}>{data.map((d) => <span key={d.label}><i style={{ background: d.color }} />{d.label} <b style={{ color: '#14213d' }}>{Math.round((d.value / total) * 1000) / 10}%</b></span>)}</div>
    </div>
  );
}
export function HBars({ rows, max, unit = '%' }: { rows: { label: string; value: number; extra?: string; color?: string }[]; max?: number; unit?: string }) {
  const m = max ?? Math.max(1, ...rows.map((r) => r.value));
  return <div>{rows.map((r) => <div className="hbar" key={r.label}><span title={r.label}>{r.label}</span><div className="track" role="meter" aria-valuenow={r.value} aria-valuemin={0} aria-valuemax={m}><div className="fill" style={{ width: `${Math.min(100, (r.value / m) * 100)}%`, ...(r.color ? { background: r.color } : {}) }} /></div><b>{r.value}{unit}</b></div>)}</div>;
}
export function Stack({ verde, amarelo, vermelho }: { verde: number; amarelo: number; vermelho: number }) {
  return <div className="stack" role="img" aria-label={`Verde ${verde}%, amarelo ${amarelo}%, vermelho ${vermelho}%`}><i style={{ width: `${verde}%`, background: COLORS.verde }} /><i style={{ width: `${amarelo}%`, background: COLORS.amarelo }} /><i style={{ width: `${vermelho}%`, background: COLORS.vermelho }} /></div>;
}
export function LineChart({ labels, series, height = 240, yMax, unit = '%', area = false }: { labels: string[]; series: { name: string; color: string; values: (number | null)[] }[]; height?: number; yMax?: number; unit?: string; area?: boolean }) {
  const W = 680, H = height, L = 40, R = 14, T = 14, B = 28;
  const all = series.flatMap((s) => s.values).filter((v): v is number => v != null);
  if (!labels.length || !all.length) return <div className="empty small">Sem dados suficientes para exibir (período vazio ou indicadores ocultados por anonimato).</div>;
  const top = yMax ?? Math.max(10, Math.ceil((Math.max(...all) * 1.15) / 10) * 10);
  const x = (i: number) => L + (labels.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (labels.length - 1)); const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(top * f));
  const step = Math.max(1, Math.ceil(labels.length / 8));
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Gráfico de linhas: ${series.map((s) => s.name).join(', ')}`}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e6ecf4" /><text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="10.5" fill="#5b6b82">{t}{unit}</text></g>)}
        {labels.map((l, i) => i % step === 0 && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10.5" fill="#5b6b82">{fmtShort(l)}</text>)}
        {series.map((s) => {
          let d = ''; let pen = false; let first = -1, last = -1;
          s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)} `; pen = true; if (first < 0) first = i; last = i; });
          return (
            <g key={s.name}>
              {area && first >= 0 && <path d={`${d} L${x(last)} ${y(0)} L${x(first)} ${y(0)} Z`} fill={s.color} opacity=".1" />}
              <path d={d} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {s.values.map((v, i) => v != null && <circle key={i} cx={x(i)} cy={y(v)} r="3.6" fill="#fff" stroke={s.color} strokeWidth="2"><title>{s.name} — semana de {fmtShort(labels[i])}: {v}{unit}</title></circle>)}
            </g>
          );
        })}
      </svg>
      {series.length > 1 && <div className="legend">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>}
    </div>
  );
}
export function BarPairs({ labels, a, b, aName, bName }: { labels: string[]; a: number[]; b: number[]; aName: string; bName: string }) {
  const W = 680, H = 200, L = 30, T = 10, B = 26; const m = Math.max(1, ...a, ...b); const n = labels.length; const bw = (W - L) / n;
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${aName} e ${bName} por semana`}>
        <line x1={L} x2={W} y1={H - B} y2={H - B} stroke="#dde4ee" />
        {labels.map((l, i) => { const h1 = (a[i] / m) * (H - T - B), h2 = (b[i] / m) * (H - T - B); const x0 = L + i * bw + bw * 0.12;
          return <g key={l}><rect x={x0} y={H - B - h1} width={bw * 0.36} height={h1} rx="3" fill={COLORS.blue}><title>{aName}: {a[i]}</title></rect><rect x={x0 + bw * 0.38} y={H - B - h2} width={bw * 0.36} height={h2} rx="3" fill={COLORS.verde}><title>{bName}: {b[i]}</title></rect>{i % Math.ceil(n / 8) === 0 && <text x={x0 + bw * 0.37} y={H - 8} textAnchor="middle" fontSize="10" fill="#5b6b82">{fmtShort(l)}</text>}</g>; })}
      </svg>
      <div className="legend"><span><i style={{ background: COLORS.blue }} />{aName}</span><span><i style={{ background: COLORS.verde }} />{bName}</span></div>
    </div>
  );
}
export function Delta({ v, unit = ' p.p.', inverse = true }: { v: number | null | undefined; unit?: string; inverse?: boolean }) {
  if (v == null) return <span className="muted">—</span>;
  const cls = v === 0 ? 'flat' : (v > 0) === inverse ? 'up' : 'down';
  return <span className={`delta ${cls}`}>{v > 0 ? '▲' : v < 0 ? '▼' : '■'} {v > 0 ? '+' : ''}{v}{unit}</span>;
}
