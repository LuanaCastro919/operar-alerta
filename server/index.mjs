import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, get, all } from './lib/db.mjs';
import { Router, HttpError, readJson, sendJson } from './lib/http.mjs';
import { initSecret, parseCookies, verifyToken } from './lib/security.mjs';
import { CAPS } from './lib/constants.mjs';
import auth from './routes/auth.mjs';
import worker from './routes/worker.mjs';
import registry from './routes/registry.mjs';
import analytics from './routes/analytics.mjs';
import planning from './routes/planning.mjs';
import content, { MATERIAIS_DIR } from './routes/content.mjs';
import reports from './routes/reports.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'web', 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.pdf': 'application/pdf', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.map': 'application/json' };
const SEC = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

export function createApp({ dbPath = process.env.DB_PATH || path.join(ROOT, 'data', 'operar-alerta.db') } = {}) {
  initSecret(path.dirname(path.resolve(dbPath)));
  openDb(dbPath);
  const router = new Router();
  [auth, worker, registry, analytics, planning, content, reports].forEach((m) => m(router));

  async function api(req, res, url) {
    const { route, params, pathMatched } = router.match(req.method, url.pathname);
    if (!route) throw new HttpError(pathMatched ? 405 : 404, pathMatched ? 'Método não permitido.' : 'Rota não encontrada.');
    const ip = (process.env.TRUST_PROXY === 'true' && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || (req.socket.remoteAddress || '').replace('::ffff:', '');
    const c = { req, res, params, ip, query: Object.fromEntries(url.searchParams), body: {}, user: null, setCookie: null };
    if (!['GET', 'HEAD'].includes(req.method)) {
      const origin = req.headers.origin;
      if (origin) {
        const allowed = [req.headers.host, ...String(process.env.ALLOWED_ORIGINS || '').split(',').map((x) => x.trim()).filter(Boolean)];
        let host = ''; try { host = new URL(origin).host; } catch { /* inválida */ }
        if (!allowed.includes(host)) throw new HttpError(403, 'Origem não permitida.');
      }
      if (!(req.headers['content-type'] || '').includes('application/json') && Number(req.headers['content-length'] || 0) > 0) throw new HttpError(415, 'Use application/json.');
      c.body = await readJson(req);
    }
    const tok = verifyToken(parseCookies(req.headers.cookie).oa_session);
    if (tok) { const u = get('SELECT * FROM users WHERE id=? AND ativo=1', tok.uid); if (u) c.user = u; }
    const { auth: needAuth, cap } = route.opts;
    if ((needAuth || cap) && !c.user) throw new HttpError(401, 'Sessão expirada ou ausente. Entre novamente.');
    if (cap && !CAPS[cap].includes(c.user.role)) throw new HttpError(403, 'Seu perfil não tem permissão para acessar este recurso.');
    const out = await route.handler(c);
    const extra = c.setCookie ? { 'Set-Cookie': c.setCookie } : {};
    if (out && out.__raw) {
      const { type, filename, body } = out.__raw;
      res.writeHead(200, { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${filename}"`, 'Content-Length': body.length, 'Cache-Control': 'no-store', ...extra });
      return res.end(body);
    }
    sendJson(res, 200, out ?? { ok: true }, extra);
  }

  function serveFile(res, file, cache) {
    const ext = path.extname(file).toLowerCase();
    const buf = fs.readFileSync(file);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': buf.length, 'Cache-Control': cache });
    res.end(buf);
  }
  function safeJoin(base, rel) { const p = path.normalize(path.join(base, rel)); return p.startsWith(base + path.sep) || p === base ? p : null; }

  return http.createServer(async (req, res) => {
    for (const [k, v] of Object.entries(SEC)) res.setHeader(k, v);
    try {
      const url = new URL(req.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      if (pathname.startsWith('/api/')) return await api(req, res, url);
      if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Método não permitido.');
      if (pathname.startsWith('/materiais/')) {
        const f = safeJoin(MATERIAIS_DIR, pathname.slice('/materiais/'.length));
        if (f && fs.existsSync(f) && fs.statSync(f).isFile()) return serveFile(res, f, 'public, max-age=300');
        throw new HttpError(404, 'Material não encontrado.');
      }
      const f = pathname === '/' ? null : safeJoin(DIST, pathname);
      if (f && fs.existsSync(f) && fs.statSync(f).isFile()) return serveFile(res, f, 'no-cache');
      if (/\.[a-z0-9]{2,5}$/i.test(pathname)) throw new HttpError(404, 'Arquivo não encontrado.');
      const index = path.join(DIST, 'index.html'); // fallback da SPA
      if (!fs.existsSync(index)) { res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Interface ainda não compilada. Execute: npm run build'); }
      serveFile(res, index, 'no-cache');
    } catch (e) {
      if (res.headersSent) return res.end();
      if (e instanceof HttpError) return sendJson(res, e.status, { erro: e.message, campos: e.details });
      console.error('[erro]', e);
      sendJson(res, 500, { erro: 'Erro interno. Tente novamente em instantes.' });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dbPath = process.env.DB_PATH || path.join(ROOT, 'data', 'operar-alerta.db');
  const server = createApp({ dbPath });
  const empty = !get('SELECT id FROM users LIMIT 1');
  const boot = async () => {
    if (empty) {
      const { seedBase, seedDemo } = await import('./seed.mjs');
      seedBase(); if (process.env.SEED_DEMO !== 'false') { seedDemo(); console.log('Obra DEMONSTRATIVA carregada (SEED_DEMO=true).'); }
    }
    const port = Number(process.env.PORT) || 3000;
    server.listen(port, () => console.log(`OPERAR ALERTA em http://localhost:${port}`));
  };
  boot();
}
