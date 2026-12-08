import { bad } from './http.mjs';
// Validador mínimo e explícito. Regras: {t:'str'|'int'|'num'|'bool'|'enum'|'date'|'arr'|'email', req, min, max, values, maxItems}
export function validate(input, schema) {
  const out = {}; const errors = {};
  const src = input && typeof input === 'object' ? input : {};
  for (const [k, r] of Object.entries(schema)) {
    let v = src[k];
    const empty = v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
    if (empty) {
      if (r.req) errors[k] = 'Campo obrigatório.';
      else if (r.t === 'arr') out[k] = [];
      else out[k] = r.def !== undefined ? r.def : null;
      continue;
    }
    switch (r.t) {
      case 'str': case 'email': {
        if (typeof v !== 'string') { errors[k] = 'Texto inválido.'; break; }
        v = v.trim();
        if (r.min && v.length < r.min) errors[k] = `Mínimo de ${r.min} caracteres.`;
        else if (v.length > (r.max || 500)) errors[k] = `Máximo de ${r.max || 500} caracteres.`;
        else if (r.t === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[k] = 'E-mail inválido.';
        else out[k] = r.t === 'email' ? v.toLowerCase() : v;
        break;
      }
      case 'int': case 'num': {
        const n = typeof v === 'string' ? Number(v) : v;
        if (typeof n !== 'number' || !Number.isFinite(n) || (r.t === 'int' && !Number.isInteger(n))) errors[k] = 'Número inválido.';
        else if (r.min !== undefined && n < r.min) errors[k] = `Mínimo ${r.min}.`;
        else if (r.max !== undefined && n > r.max) errors[k] = `Máximo ${r.max}.`;
        else out[k] = n;
        break;
      }
      case 'bool': out[k] = v === true || v === 1 || v === 'true'; break;
      case 'enum':
        if (!r.values.includes(v)) errors[k] = 'Valor não permitido.'; else out[k] = v; break;
      case 'date':
        if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) errors[k] = 'Data inválida (AAAA-MM-DD).';
        else out[k] = v;
        break;
      case 'arr':
        if (!Array.isArray(v)) errors[k] = 'Lista inválida.';
        else if (r.maxItems && v.length > r.maxItems) errors[k] = `Máximo de ${r.maxItems} itens.`;
        else if (r.values && !v.every((x) => r.values.includes(x))) errors[k] = 'Item não permitido.';
        else out[k] = [...new Set(v)];
        break;
      default: out[k] = v;
    }
  }
  if (Object.keys(errors).length) throw bad('Verifique os campos informados.', errors);
  return out;
}
