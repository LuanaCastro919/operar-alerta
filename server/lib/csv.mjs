// CSV em UTF-8 com BOM e separador ";" (abre corretamente no Excel pt-BR). Protege contra injeção de fórmulas.
const cell = (v) => {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (colunas, linhas) => '\uFEFF' + [colunas.join(';'), ...linhas.map((r) => r.map(cell).join(';'))].join('\r\n') + '\r\n';
