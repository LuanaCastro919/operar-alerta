export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs><linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#12b5d6" /><stop offset="1" stopColor="#1456a8" /></linearGradient></defs>
      <path d="M24 3l17 7v12c0 11-7 19-17 23C14 41 7 33 7 22V10z" fill="url(#lg1)" />
      <path d="M24 3l17 7v12c0 11-7 19-17 23z" fill="#000" opacity=".12" />
      <path d="M24 13v13" stroke="#f5b700" strokeWidth="4.2" strokeLinecap="round" />
      <circle cx="24" cy="33" r="2.6" fill="#fff" />
      <path d="M13 27l3-3 3 3M29 27l3-3 3 3" stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export function Logo({ light = true, sub = true }: { light?: boolean; sub?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, color: light ? '#fff' : 'var(--navy-900)' }}>
      <LogoMark />
      <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05 }}>
        <span style={{ fontWeight: 800, letterSpacing: '.09em', fontSize: '1.02rem' }}>OPERAR <span style={{ color: '#f5b700' }}>ALERTA</span></span>
        {sub && <span style={{ fontSize: '.62rem', letterSpacing: '.14em', opacity: .7, textTransform: 'uppercase' }}>Gestão preventiva psicossocial</span>}
      </span>
    </span>
  );
}
