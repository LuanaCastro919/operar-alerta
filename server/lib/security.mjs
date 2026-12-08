import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('hex')}$${h.toString('hex')}`;
}
export function verifyPassword(pw, stored) {
  try {
    const [alg, saltHex, hashHex] = String(stored).split('$');
    if (alg !== 'scrypt') return false;
    const h = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 });
    const exp = Buffer.from(hashHex, 'hex');
    return exp.length === h.length && crypto.timingSafeEqual(h, exp);
  } catch { return false; }
}

let SECRET;
export function initSecret(dataDir) {
  if (process.env.SESSION_SECRET) { SECRET = process.env.SESSION_SECRET; return; }
  const f = path.join(dataDir, '.secret');
  try { SECRET = fs.readFileSync(f, 'utf8').trim(); }
  catch { SECRET = crypto.randomBytes(48).toString('hex'); fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(f, SECRET, { mode: 0o600 }); }
}
const b64 = (b) => Buffer.from(b).toString('base64url');
export function signToken(payload, ttlSec = 8 * 3600) {
  const body = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec }));
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}
export function verifyToken(tok) {
  if (!tok || typeof tok !== 'string' || !tok.includes('.')) return null;
  const [body, sig] = tok.split('.');
  const exp = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(exp);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() / 1000 ? p : null;
  } catch { return null; }
}
export function parseCookies(h = '') {
  const o = {};
  for (const part of h.split(';')) { const i = part.indexOf('='); if (i > 0) o[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); }
  return o;
}
// Limitador simples de tentativas de login (memória do processo)
const attempts = new Map();
export function loginLimiter(key) {
  const now = Date.now(); const w = 15 * 60 * 1000;
  const a = (attempts.get(key) || []).filter((t) => now - t < w);
  attempts.set(key, a);
  return { blocked: a.length >= 8, fail: () => { a.push(now); attempts.set(key, a); }, reset: () => attempts.delete(key) };
}
