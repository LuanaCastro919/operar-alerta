import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createApp } from '../server/index.mjs';
import { openDb, run, get, closeDb } from '../server/lib/db.mjs';
import { seedBase, seedDemo, DEMO_PASSWORD } from '../server/seed.mjs';
import { hashPassword } from '../server/lib/security.mjs';

let server, base; const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-'));
class Client {
  constructor() { this.cookie = ''; }
  async call(method, url, body, headers = {}) {
    const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(this.cookie ? { Cookie: this.cookie } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) this.cookie = sc.split(';')[0];
    const ct = r.headers.get('content-type') || '';
    const data = ct.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer());
    return { status: r.status, data, headers: r.headers };
  }
  get(u) { return this.call('GET', u); } post(u, b, h) { return this.call('POST', u, b ?? {}, h); } put(u, b) { return this.call('PUT', u, b); } patch(u, b) { return this.call('PATCH', u, b); } del(u) { return this.call('DELETE', u); }
}
async function login(role) { const c = new Client(); const r = await c.post('/api/auth/login', { email: `${role}@operaralerta.demo`, senha: DEMO_PASSWORD }); assert.equal(r.status, 200, `login ${role}`); return c; }

before(async () => {
  process.env.SEED_DEMO = 'true';
  server = createApp({ dbPath: path.join(tmp, 't.db') });
  seedBase(); seedDemo();
  await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); closeDb(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('autenticação: perfis, senha incorreta e rotas sem sessão', async () => {
  for (const role of ['trabalhador', 'tecnico', 'sst', 'cipa', 'gestor', 'admin']) { const c = await login(role); const me = await c.get('/api/me'); assert.equal(me.data.role, role); assert.ok(me.data.can.length > 0); }
  const c = new Client();
  assert.equal((await c.post('/api/auth/login', { email: 'sst@operaralerta.demo', senha: 'errada123' })).status, 401);
  assert.equal((await c.get('/api/me')).status, 401);
  assert.equal((await c.get('/api/analytics/overview')).status, 401);
  assert.equal((await c.post('/api/auth/login', { email: 'x', senha: '' })).status, 400);
});

test('trabalhador: contexto, check-in, duplicidade, validações e histórico', async () => {
  const w = await login('trabalhador');
  const me = (await w.get('/api/me')).data;
  assert.equal(me.contexto.obra, 'Residencial Boa Vista'); assert.equal(me.contexto.fase, 'Estrutura');
  const home = (await w.get('/api/worker/home')).data; assert.equal(home.checkinHoje, null); assert.ok(home.canais.length >= 2);
  assert.equal((await w.post('/api/worker/context', { confirmado: false })).status, 400); // sem motivo
  assert.equal((await w.post('/api/worker/context', { confirmado: false, motivo: 'Estou apoiando outra equipe' })).status, 200);
  assert.equal((await w.post('/api/worker/checkin', { nivel: 'amarelo', fatores: [] })).status, 400);
  assert.equal((await w.post('/api/worker/checkin', { nivel: 'amarelo', fatores: ['Fadiga', 'Sobrecarga', 'Conflitos', 'Retrabalho'] })).status, 400);
  assert.equal((await w.post('/api/worker/checkin', { nivel: 'roxo', fatores: [] })).status, 400);
  assert.equal((await w.post('/api/worker/checkin', { nivel: 'amarelo', fatores: ['Fadiga', 'Sobrecarga'], observacoes: 'Dia puxado' })).status, 200);
  const dup = await w.post('/api/worker/checkin', { nivel: 'amarelo', fatores: ['Fadiga'] }); assert.equal(dup.status, 409);
  const r = (await w.get('/api/worker/home')).data; assert.equal(r.checkinHoje.nivel, 'amarelo'); assert.match(r.checkinHoje.aviso, /não é diagnóstico/);
  assert.equal(JSON.stringify(r.checkinHoje.resultado).match(/apto|inapto/i), null);
  const hist = (await w.get('/api/worker/checkins')).data; assert.equal(hist[0].fatores.length, 2);
  const row = get("SELECT divergente,motivo_divergencia FROM checkins c JOIN users u ON u.id=c.user_id WHERE u.email='trabalhador@operaralerta.demo' ORDER BY c.id DESC"); assert.equal(row.divergente, 1);
  assert.equal((await w.post('/api/worker/context', { confirmado: true })).status, 409); // após check-in não altera
});

test('vermelho orienta procurar o responsável', async () => {
  run("INSERT INTO users(email,nome,senha_hash,role,equipe_id) SELECT 'v@x.demo','Teste Vermelho',senha_hash,'trabalhador',equipe_id FROM users WHERE email='trabalhador@operaralerta.demo'");
  const w = new Client(); await w.post('/api/auth/login', { email: 'v@x.demo', senha: DEMO_PASSWORD });
  const r = await w.post('/api/worker/checkin', { nivel: 'vermelho', fatores: ['Sobrecarga'] }); assert.equal(r.status, 200); assert.equal(r.data.resultado.procurarResponsavel, true);
  const g = await w.post('/api/worker/checkin', { nivel: 'verde' }); assert.equal(g.status, 409);
});

test('segurança: trabalhador não acessa rotas administrativas', async () => {
  const w = await login('trabalhador');
  for (const u of ['/api/analytics/overview', '/api/analytics/mapa?obra=1', '/api/analytics/gestor', '/api/riscos', '/api/acoes', '/api/diario', '/api/obras', '/api/obras/1/arvore', '/api/users', '/api/reports/indicadores', '/api/settings'])
    assert.equal((await w.get(u)).status, 403, u);
  assert.equal((await w.post('/api/riscos', {})).status, 403);
  assert.equal((await w.post('/api/dds', {})).status, 403);
  const s = await login('sst'); assert.equal((await s.get('/api/worker/home')).status, 403); // staff não usa API do trabalhador
});

test('segurança: CSRF por origem, JSON obrigatório e cookie HttpOnly', async () => {
  const c = new Client();
  const r = await c.post('/api/auth/login', { email: 'sst@operaralerta.demo', senha: DEMO_PASSWORD }, { Origin: 'http://evil.example' }); assert.equal(r.status, 403);
  const ok = await c.post('/api/auth/login', { email: 'sst@operaralerta.demo', senha: DEMO_PASSWORD }); assert.match(ok.headers.get('set-cookie'), /HttpOnly/); assert.match(ok.headers.get('set-cookie'), /SameSite=Lax/);
  assert.equal(ok.headers.get('x-frame-options'), 'DENY');
  const raw = await fetch(base + '/api/riscos', { method: 'POST', headers: { 'Content-Type': 'text/plain', Cookie: c.cookie }, body: 'x=1' }); assert.equal(raw.status, 415);
});

test('SST: dashboard, filtros e anonimização por tamanho mínimo de grupo', async () => {
  const s = await login('sst');
  const o = (await s.get('/api/analytics/overview?obra=1')).data;
  assert.equal(o.totais.obras, 1); assert.ok(o.resumo.checkins > 1000); assert.equal(o.resumo.pctVerde + o.resumo.pctAmarelo + o.resumo.pctVermelho > 99, true);
  assert.ok(o.fatores.lista.length >= 5); assert.equal(o.porFase.length, 5); assert.ok(o.semanal.length >= 8); assert.equal(o.semanalFatores.fatores.length, 3);
  const f = (await s.get('/api/analytics/overview?obra=1&fase=3')).data; assert.equal(f.porFase.length, 1); assert.ok(f.resumo.checkins < o.resumo.checkins);
  const e = (await s.get('/api/analytics/overview?obra=1&from=2020-01-01&to=2020-01-02')).data; assert.equal(e.resumo.suprimido, true); // sem respondentes → oculto
  const all = (await s.get('/api/analytics/overview')).data; assert.equal(all.escopo.demo, true); assert.equal(all.escopo.obras.length, 2);
  // Equipe de apoio (3 pessoas) deve ficar suprimida no mapa
  const m = (await s.get('/api/analytics/mapa?obra=1')).data; const pint = m.fases.find((x) => x.nome === 'Acabamento').frentes.find((x) => x.nome === 'Pintura');
  const apoio = pint.equipes.find((x) => /Apoio/.test(x.nome)); assert.equal(apoio.stats.suprimido, true); assert.equal(apoio.stats.verde, undefined);
  const normal = pint.equipes.find((x) => /Pintura/.test(x.nome)); assert.ok(normal.stats.atencao > 0);
  // nenhuma resposta individual no payload
  const blob = JSON.stringify([o, m]); assert.ok(!/observacoes|user_id|João Pereira|trabalhador@/.test(blob));
  assert.equal((await s.get('/api/analytics/mapa')).status, 400);
  assert.equal((await s.get('/api/analytics/overview?from=2026-13-40')).status, 400);
  // comparação de períodos
  const cmp = (await s.get('/api/analytics/mapa?obra=1&from=2026-10-12&to=2026-12-06&cmpFrom=2026-09-01&cmpTo=2026-10-11')).data; assert.ok(cmp.fases[0].cmp);
});

test('SST: efeito da intervenção é visível nos dados (Alvenaria e comunicação)', async () => {
  const s = await login('sst');
  const m = (await s.get('/api/analytics/overview?obra=1&fase=3&from=2000-01-01')).data;
  const serie = m.semanalFatores.serie; const k = m.semanalFatores.fatores.includes('Falhas de comunicação') ? 'Falhas de comunicação' : null; assert.ok(k);
  const v = serie.map((x) => x[k]).filter((x) => x != null); assert.ok(v[0] > v[v.length - 1] + 10, `esperava queda, obteve ${v}`);
});

test('mudança do tamanho mínimo de grupo (admin) suprime mais indicadores', async () => {
  const a = await login('admin'); const s = await login('sst');
  assert.equal((await s.put('/api/settings', { min_grupo: 8 })).status, 403);
  assert.equal((await a.put('/api/settings', { min_grupo: 2 })).status, 400);
  assert.equal((await a.put('/api/settings', { min_grupo: 8 })).status, 200);
  const m = (await s.get('/api/analytics/mapa?obra=1')).data; assert.equal(m.fases[0].frentes[0].equipes[0].stats.suprimido, true);
  await a.put('/api/settings', { min_grupo: 5 });
});

test('matriz de riscos: CRUD, nível calculado, validação e escopo', async () => {
  const t = await login('tecnico');
  const bad = await t.post('/api/riscos', { obra_id: 1, fator: 'Fadiga', probabilidade: 9, gravidade: 2 }); assert.equal(bad.status, 400);
  const mal = await t.post('/api/riscos', { obra_id: 1, fase_id: 6, fator: 'Fadiga', probabilidade: 3, gravidade: 3 }); assert.equal(mal.status, 403); // fase de outra obra
  const ok = await t.post('/api/riscos', { obra_id: 1, fase_id: 1, fator: 'Fadiga', probabilidade: 5, gravidade: 4, medida: 'Pausas' }); assert.equal(ok.status, 200); assert.equal(ok.data.nivel, 'Crítico');
  assert.equal((await t.put(`/api/riscos/${ok.data.id}`, { obra_id: 1, fase_id: 1, fator: 'Fadiga', probabilidade: 2, gravidade: 2, status: 'monitorando' })).data.nivel, 'Baixo');
  const list = (await t.get('/api/riscos?obra=1&nivel=Alto')).data; assert.ok(list.length >= 4);
  assert.equal((await t.del(`/api/riscos/${ok.data.id}`)).status, 200);
  const g = await login('gestor'); assert.equal((await g.get('/api/riscos')).status, 200); assert.equal((await g.post('/api/riscos', { obra_id: 1, fator: 'Fadiga', probabilidade: 1, gravidade: 1 })).status, 403);
});

test('plano de ação: criar, atualizar status, histórico, eficácia e permissões', async () => {
  const s = await login('sst'); const base = { obra_id: 1, fase_id: 5, fator: 'Retrabalho', evidencias: 'Teste', medida: 'Checklist de conferência antes da execução', nivel_controle: 2, responsavel: 'Gestão', prazo: '2027-01-15', indicador: 'Citações de retrabalho', verificacao: 'Reavaliar em 30 dias' };
  assert.equal((await s.post('/api/acoes', { ...base, prazo: 'ontem' })).status, 400);
  assert.equal((await s.post('/api/acoes', { ...base, nivel_controle: 4 })).status, 400);
  const c = await s.post('/api/acoes', base); assert.equal(c.status, 200);
  assert.equal((await s.patch(`/api/acoes/${c.data.id}/status`, { status: 'em_andamento', nota: 'Iniciada' })).status, 200);
  assert.equal((await s.patch(`/api/acoes/${c.data.id}/status`, { status: 'invalido' })).status, 400);
  await s.patch(`/api/acoes/${c.data.id}/status`, { status: 'concluida' });
  const h = (await s.get(`/api/acoes/${c.data.id}/historico`)).data; assert.equal(h.length, 3); assert.equal(h[0].para, 'concluida');
  const ef = (await s.get(`/api/acoes/${c.data.id}/eficacia`)).data; assert.equal(ef.fator, 'Retrabalho'); assert.ok(ef.antes);
  const cipa = await login('cipa'); assert.equal((await cipa.get('/api/acoes')).status, 200); assert.equal((await cipa.patch(`/api/acoes/${c.data.id}/status`, { status: 'pendente' })).status, 403);
  const ge = await login('gestor'); assert.equal((await ge.patch(`/api/acoes/${c.data.id}/status`, { status: 'em_reavaliacao' })).status, 200); assert.equal((await ge.del(`/api/acoes/${c.data.id}`)).status, 403);
  assert.equal((await s.del(`/api/acoes/${c.data.id}`)).status, 200);
  const list = (await s.get('/api/acoes?obra=1')).data; assert.ok(list.some((a) => a.atrasada)); assert.ok(list.every((a) => a.obra_id === 1));
});

test('diário psicossocial e DDS', async () => {
  const ci = await login('cipa');
  const d = await ci.post('/api/diario', { obra_id: 1, data: '2026-12-02', tipo: 'observacao', titulo: 'Relatos de fadiga na fundação', fator: 'Fadiga' }); assert.equal(d.status, 200);
  const l = (await ci.get('/api/diario?obra=1')).data; const x = l.find((i) => i.id === d.data.id); assert.equal(x.semana, '2026-11-30'); assert.ok(x.semana_num > 0);
  assert.equal((await ci.post('/api/diario', { obra_id: 1, data: '2026-12-02', tipo: 'x', titulo: 'a' })).status, 400);
  assert.equal((await ci.post('/api/diario', { obra_id: 1, data: '2026-12-02', tipo: 'acao', titulo: 'Ligada a ação inexistente', acao_id: 9999 })).status, 400);
  assert.equal((await ci.del(`/api/diario/${d.data.id}`)).status, 200);
  const ge = await login('gestor'); assert.equal((await ge.post('/api/diario', { obra_id: 1, data: '2026-12-02', tipo: 'observacao', titulo: 'Gestor não registra' })).status, 403);
  const t = await login('tecnico'); const g = await t.post('/api/dds/gerar', { tema: 'Fadiga', obra_id: 1 }); assert.equal(g.status, 200);
  for (const k of ['tema', 'objetivo', 'mensagem', 'pergunta', 'orientacao', 'fechamento']) assert.ok(g.data[k], k);
  const sv = await t.post('/api/dds', g.data); assert.equal(sv.status, 200);
  assert.equal((await t.put(`/api/dds/${sv.data.id}`, { ...g.data, titulo: 'DDS editado' })).status, 200);
  const w = await login('trabalhador'); assert.ok((await w.get('/api/dds')).data.some((i) => i.titulo === 'DDS editado'));
  const s2 = await login('sst'); assert.equal((await s2.del(`/api/dds/${sv.data.id}`)).status, 200);
});

test('Minha Obra: cadastro hierárquico, vínculos e travas de exclusão', async () => {
  const s = await login('sst'); const t = await login('tecnico');
  assert.equal((await t.post('/api/obras', { nome: 'Obra X' })).status, 403);
  const o = await s.post('/api/obras', { nome: 'Edifício Real Teste', endereco: 'Rua A' }); assert.equal(o.status, 200);
  const f = await s.post('/api/fases', { obra_id: o.data.id, nome: 'Fundação', ordem: 1 }); const fr = await s.post('/api/frentes', { fase_id: f.data.id, nome: 'Frente 1' });
  const eq = await s.post('/api/equipes', { frente_id: fr.data.id, nome: 'Equipe 1' });
  const w = await s.post('/api/trabalhadores', { nome: 'Maria Teste', email: 'maria@teste.com', equipe_id: eq.data.id, senha: 'Senha@1234' }); assert.equal(w.status, 200);
  assert.equal((await s.post('/api/trabalhadores', { nome: 'Outra', email: 'maria@teste.com', equipe_id: eq.data.id, senha: 'Senha@1234' })).status, 409);
  const tree = (await s.get(`/api/obras/${o.data.id}/arvore`)).data; assert.equal(tree.fases[0].frentes[0].equipes[0].trabalhadores[0].nome, 'Maria Teste');
  assert.equal((await s.put(`/api/obras/${o.data.id}`, { nome: 'Edifício Real Teste II', status: 'pausada' })).status, 200);
  const mw = new Client(); await mw.post('/api/auth/login', { email: 'maria@teste.com', senha: 'Senha@1234' });
  assert.equal((await mw.post('/api/worker/checkin', { nivel: 'verde' })).status, 200);
  assert.equal((await s.del(`/api/obras/${o.data.id}`)).status, 409); // tem check-ins
  const real = (await s.get('/api/analytics/overview?obra=all-real')).data; assert.equal(real.escopo.demo, false); assert.equal(real.escopo.obras.length, 1); // dados reais não se misturam com demo
  assert.equal((await s.get('/api/analytics/overview?obra=all-demo')).data.escopo.obras.length, 2);
});

test('escopo por obra: usuário vinculado não enxerga outras obras', async () => {
  run("INSERT INTO users(email,nome,senha_hash,role,obra_id) VALUES('so@x.demo','Só Pátio',(SELECT senha_hash FROM users WHERE role='sst' LIMIT 1),'sst',2)");
  const c = new Client(); await c.post('/api/auth/login', { email: 'so@x.demo', senha: DEMO_PASSWORD });
  assert.equal((await c.get('/api/analytics/overview?obra=1')).status, 403); assert.equal((await c.get('/api/obras/1/arvore')).status, 403);
  assert.equal((await c.get('/api/analytics/mapa?obra=1')).status, 403);
  assert.equal((await c.post('/api/riscos', { obra_id: 1, fator: 'Fadiga', probabilidade: 1, gravidade: 1 })).status, 403);
  assert.deepEqual((await c.get('/api/obras')).data.map((o) => o.id), [2]);
  assert.ok((await c.get('/api/riscos')).data.every((r) => r.obra_id === 2));
});

test('gestor: comparação de obras, tendências, pendências e eficácia', async () => {
  const g = await login('gestor'); const r = await g.get('/api/analytics/gestor'); assert.equal(r.status, 200);
  assert.ok(r.data.obras.length >= 2); assert.ok(r.data.tendFatores.length > 0); assert.ok(r.data.pendencias.some((p) => p.atrasada)); assert.ok(r.data.evolucaoAcoes.length > 0); assert.ok(r.data.eficacia.length > 0);
  assert.equal((await (await login('tecnico')).get('/api/analytics/gestor')).status, 403);
});

test('relatórios: JSON, CSV e PDF reais', async () => {
  const g = await login('gestor');
  for (const t of ['indicadores', 'checkins', 'fatores', 'fases', 'evolucao', 'planos', 'acompanhamento']) {
    const j = await g.get(`/api/reports/${t}?obra=1`); assert.equal(j.status, 200, t); assert.ok(j.data.colunas.length > 0);
    const csv = await g.get(`/api/reports/${t}?obra=1&formato=csv`); assert.equal(csv.status, 200); assert.match(csv.headers.get('content-disposition'), /\.csv/); assert.equal(csv.data.toString('utf8').charCodeAt(0), 0xfeff);
    const pdf = await g.get(`/api/reports/${t}?obra=1&formato=pdf`); assert.equal(pdf.status, 200); assert.equal(pdf.data.subarray(0, 5).toString(), '%PDF-'); assert.match(pdf.data.subarray(-8).toString(), /%%EOF/);
  }
  assert.equal((await g.get('/api/reports/xxx')).status, 400);
  assert.equal((await g.get('/api/reports/indicadores?formato=docx')).status, 400);
  fs.writeFileSync(path.join(tmp, 'r.pdf'), (await g.get('/api/reports/fases?obra=1&formato=pdf')).data);
});

test('administração de usuários e biblioteca', async () => {
  const a = await login('admin');
  const u = await a.post('/api/users', { nome: 'Novo Técnico', email: 'novo@x.com', role: 'tecnico', senha: 'Abcdef@123' }); assert.equal(u.status, 200);
  assert.equal((await a.post('/api/users', { nome: 'Dup', email: 'novo@x.com', role: 'tecnico', senha: 'Abcdef@123' })).status, 409);
  assert.equal((await a.put(`/api/users/${u.data.id}`, { nome: 'Novo Técnico', email: 'novo@x.com', role: 'cipa', ativo: false })).status, 200);
  const c = new Client(); assert.equal((await c.post('/api/auth/login', { email: 'novo@x.com', senha: 'Abcdef@123' })).status, 401); // inativo
  const me = (await a.get('/api/me')).data; assert.equal((await a.put(`/api/users/${me.id}`, { nome: me.nome, email: me.email, role: 'sst', ativo: true })).status, 400);
  assert.equal((await (await login('sst')).get('/api/users')).status, 403);
  const pub = await new Client().get('/api/public/biblioteca?categoria=NR-1'); assert.equal(pub.status, 200); assert.ok(pub.data.length >= 2);
  assert.equal((await new Client().get('/api/biblioteca')).status, 401);
  assert.equal((await a.post('/api/biblioteca', { categoria: 'NR-1', titulo: 'Item', url: 'javascript:alert(1)' })).status, 403);
});

test('limitador de tentativas de login', async () => {
  const c = new Client(); let last;
  for (let i = 0; i < 10; i++) last = await c.post('/api/auth/login', { email: 'bloqueio@x.com', senha: 'senhaerrada' });
  assert.equal(last.status, 429);
});

test('arquivos estáticos e rota inexistente', async () => {
  const r = await fetch(base + '/api/nao-existe'); assert.equal(r.status, 404);
  const t = await fetch(base + '/..%2f..%2fetc%2fpasswd'); assert.ok([404, 503, 200].includes(t.status)); if (t.status === 200) assert.ok(!(await t.text()).includes('root:'));
});
