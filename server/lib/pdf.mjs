// Gerador mínimo de PDF (texto + retângulos) sem dependências. Fontes Helvetica padrão, codificação WinAnsi.
const W = 595, H = 842, M = 42;
const NAVY = [0.043, 0.122, 0.239], CYAN = [0.0, 0.62, 0.78], GRAY = [0.4, 0.45, 0.5], LIGHT = [0.94, 0.96, 0.98];
const clean = (s) => String(s ?? '').replace(/[→]/g, '->').replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[•·]/g, '-').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
const esc = (s) => clean(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const col = (c) => c.map((x) => x.toFixed(3)).join(' ');
const cw = (s, size, bold) => clean(s).length * size * (bold ? 0.56 : 0.5);
function wrap(text, width, size, bold) {
  const out = []; let line = '';
  for (const w of clean(text).split(/\s+/)) {
    const t = line ? `${line} ${w}` : w;
    if (cw(t, size, bold) <= width) line = t; else { if (line) out.push(line); line = w; while (cw(line, size, bold) > width) { const n = Math.max(1, Math.floor(width / (size * (bold ? 0.56 : 0.5)))); out.push(line.slice(0, n)); line = line.slice(n); } }
  }
  if (line) out.push(line); return out.length ? out : [''];
}

export function buildPdf({ titulo, subtitulo, aviso, secoes, rodape }) {
  const pages = []; let ops, y;
  const newPage = () => { ops = []; pages.push(ops); y = H - M; };
  const text = (x, yy, size, s, { bold, color = [0, 0, 0] } = {}) => ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${col(color)} rg ${x.toFixed(1)} ${yy.toFixed(1)} Td (${esc(s)}) Tj ET`);
  const rect = (x, yy, w, h, color) => ops.push(`${col(color)} rg ${x.toFixed(1)} ${yy.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  const need = (h) => { if (y - h < M + 28) newPage(); };

  newPage();
  rect(0, H - 92, W, 92, NAVY); rect(0, H - 96, W, 4, CYAN);
  text(M, H - 40, 9, 'OPERAR ALERTA  |  Identificar. Prevenir. Acompanhar. Agir.', { color: [0.6, 0.85, 0.95] });
  text(M, H - 66, 18, titulo, { bold: true, color: [1, 1, 1] });
  y = H - 116;
  if (subtitulo) for (const l of wrap(subtitulo, W - 2 * M, 9.5)) { text(M, y, 9.5, l, { color: GRAY }); y -= 13; }
  if (aviso) { y -= 4; const ls = wrap(aviso, W - 2 * M - 16, 9, true); rect(M, y - ls.length * 12 - 6, W - 2 * M, ls.length * 12 + 12, [1, 0.96, 0.8]); ls.forEach((l, i) => text(M + 8, y - 10 - i * 12, 9, l, { bold: true, color: [0.5, 0.35, 0] })); y -= ls.length * 12 + 22; }

  for (const s of secoes) {
    need(60); y -= 8; text(M, y, 12.5, s.titulo, { bold: true, color: NAVY }); rect(M, y - 4, 40, 2, CYAN); y -= 20;
    for (const p of s.paragrafos || []) for (const l of wrap(p, W - 2 * M, 9.5)) { need(14); text(M, y, 9.5, l); y -= 13; }
    if (s.kpis) { need(48); const n = s.kpis.length, bw = (W - 2 * M - (n - 1) * 8) / n; s.kpis.forEach((k, i) => { const x = M + i * (bw + 8); rect(x, y - 36, bw, 40, LIGHT); text(x + 8, y - 14, 15, k[1], { bold: true, color: NAVY }); text(x + 8, y - 28, 7.5, k[0], { color: GRAY }); }); y -= 54; }
    if (s.barras) for (const b of s.barras) {
      need(16); const bw = 230; text(M, y, 9, b.rotulo); rect(M + 170, y - 2, bw, 9, LIGHT);
      rect(M + 170, y - 2, Math.max(1, bw * Math.min(1, b.valor / (b.max || 1))), 9, b.cor || CYAN); text(M + 170 + bw + 8, y, 9, b.texto ?? String(b.valor), { bold: true }); y -= 15;
    }
    if (s.tabela) {
      const { colunas, linhas } = s.tabela; const total = W - 2 * M;
      const wts = colunas.map((c, i) => Math.min(34, Math.max(11, c.length, ...linhas.slice(0, 40).map((r) => clean(r[i]).length)))); const sum = wts.reduce((a, b) => a + b, 0);
      const ws = wts.map((w) => (w / sum) * total); const size = colunas.length > 7 ? 7 : 8;
      const head = () => { need(24); rect(M, y - 5, total, 17, NAVY); let x = M; colunas.forEach((c, i) => { text(x + 3, y, size, wrap(c, ws[i] - 6, size, true)[0], { bold: true, color: [1, 1, 1] }); x += ws[i]; }); y -= 20; };
      head(); let z = 0;
      for (const row of linhas) {
        const cells = row.map((v, i) => wrap(v ?? '', ws[i] - 6, size)); const lines = Math.min(4, Math.max(...cells.map((c) => c.length)));
        const h = lines * (size + 3) + 5; if (y - h < M + 28) { newPage(); head(); }
        if (z++ % 2 === 0) rect(M, y - h + (size + 1), total, h, LIGHT);
        let x = M; cells.forEach((c, i) => { c.slice(0, lines).forEach((l, j) => text(x + 3, y - j * (size + 3), size, l)); x += ws[i]; }); y -= h;
      }
      if (!linhas.length) { text(M + 3, y, 9, 'Nenhum registro no período/filtro selecionado.', { color: GRAY }); y -= 14; }
    }
    y -= 6;
  }
  pages.forEach((p, i) => { ops = p; rect(M, M - 6, W - 2 * M, 0.6, [0.8, 0.84, 0.88]); text(M, M - 18, 7.5, rodape || 'OPERAR ALERTA - indicadores coletivos e anonimizados; apoio a gestao preventiva, nao substitui avaliacao tecnica de SST.', { color: GRAY }); text(W - M - 40, M - 18, 7.5, `Pagina ${i + 1}/${pages.length}`, { color: GRAY }); });

  const objs = [];
  const add = (s) => { objs.push(s); return objs.length; };
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(`<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  pages.forEach((p, i) => {
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`);
    const body = Buffer.from(p.join('\n'), 'latin1'); add({ stream: body });
  });
  const chunks = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1')]; const off = []; let pos = chunks[0].length;
  objs.forEach((o, i) => {
    off.push(pos);
    const b = typeof o === 'string' ? Buffer.from(`${i + 1} 0 obj\n${o}\nendobj\n`, 'latin1')
      : Buffer.concat([Buffer.from(`${i + 1} 0 obj\n<< /Length ${o.stream.length} >>\nstream\n`, 'latin1'), o.stream, Buffer.from('\nendstream\nendobj\n', 'latin1')]);
    chunks.push(b); pos += b.length;
  });
  let xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`; for (const o of off) xref += `${String(o).padStart(10, '0')} 00000 n \n`;
  chunks.push(Buffer.from(`${xref}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`, 'latin1'));
  return Buffer.concat(chunks);
}
