import { all, get, run, tx } from '../lib/db.mjs';
import { bad, forbidden, notFound } from '../lib/http.mjs';
import { validate } from '../lib/validate.mjs';
import { FATORES, STATUS_ACAO, STATUS_RISCO, nivelRisco } from '../lib/constants.mjs';
import { assertObra, assertHierarquia, audit, obrasDoUsuario, mondayOf, isoWeek, today } from '../lib/util.mjs';
import { eficacia } from '../lib/analytics.mjs';

function scopeWhere(user, q, alias = 't') {
  const ids = obrasDoUsuario(user); const p = [];
  if (!ids.length) return { s: '0', p };
  let s = `${alias}.obra_id IN (${ids.map(() => '?').join(',')})`; p.push(...ids);
  if (q.obra && /^\d+$/.test(q.obra)) { assertObra(user, q.obra); s += ` AND ${alias}.obra_id=?`; p.push(Number(q.obra)); }
  if (q.fase && /^\d+$/.test(q.fase)) { s += ` AND ${alias}.fase_id=?`; p.push(Number(q.fase)); }
  if (q.frente && /^\d+$/.test(q.frente)) { s += ` AND ${alias}.frente_id=?`; p.push(Number(q.frente)); }
  return { s, p };
}
const J = (t) => `LEFT JOIN obras o ON o.id=${t}.obra_id LEFT JOIN fases f ON f.id=${t}.fase_id LEFT JOIN frentes fr ON fr.id=${t}.frente_id`;

export default function (r) {
  // ---------- Matriz de riscos
  const rSchema = {
    obra_id: { t: 'int', req: true, min: 1 }, fase_id: { t: 'int', min: 1 }, frente_id: { t: 'int', min: 1 },
    fator: { t: 'enum', req: true, values: FATORES }, evidencias: { t: 'str', max: 1000 },
    probabilidade: { t: 'int', req: true, min: 1, max: 5 }, gravidade: { t: 'int', req: true, min: 1, max: 5 },
    medida: { t: 'str', max: 600 }, responsavel: { t: 'str', max: 120 }, prazo: { t: 'date' }, status: { t: 'enum', values: STATUS_RISCO, def: 'aberto' },
  };
  r.get('/api/riscos', { auth: true, cap: 'risks.view' }, (c) => {
    const { s, p } = scopeWhere(c.user, c.query, 'r');
    let extra = ''; if (c.query.nivel) { extra += ' AND r.nivel=?'; p.push(c.query.nivel); } if (c.query.status) { extra += ' AND r.status=?'; p.push(c.query.status); }
    return all(`SELECT r.*, o.nome obra_nome, f.nome fase_nome, fr.nome frente_nome, o.demo, (SELECT COUNT(*) FROM acoes a WHERE a.risco_id=r.id) acoes FROM riscos r ${J('r')} WHERE ${s}${extra} ORDER BY r.pontuacao DESC, r.id DESC`, ...p);
  });
  r.post('/api/riscos', { auth: true, cap: 'risks.edit' }, (c) => {
    const d = validate(c.body, rSchema); assertObra(c.user, d.obra_id); assertHierarquia(d.obra_id, d.fase_id, d.frente_id);
    const n = nivelRisco(d.probabilidade, d.gravidade);
    const res = run('INSERT INTO riscos(obra_id,fase_id,frente_id,fator,evidencias,probabilidade,gravidade,pontuacao,nivel,medida,responsavel,prazo,status,criado_por) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      d.obra_id, d.fase_id, d.frente_id, d.fator, d.evidencias, d.probabilidade, d.gravidade, n.pontuacao, n.nivel, d.medida, d.responsavel, d.prazo, d.status, c.user.id);
    audit(c.user, 'risco_criado', 'riscos', res.lastInsertRowid, d.fator, c.ip);
    return { id: Number(res.lastInsertRowid), ...n };
  });
  r.put('/api/riscos/:id', { auth: true, cap: 'risks.edit' }, (c) => {
    const id = Number(c.params.id); const old = get('SELECT * FROM riscos WHERE id=?', id); if (!old) throw notFound(); assertObra(c.user, old.obra_id);
    const d = validate(c.body, rSchema); assertObra(c.user, d.obra_id); assertHierarquia(d.obra_id, d.fase_id, d.frente_id);
    const n = nivelRisco(d.probabilidade, d.gravidade);
    run("UPDATE riscos SET obra_id=?,fase_id=?,frente_id=?,fator=?,evidencias=?,probabilidade=?,gravidade=?,pontuacao=?,nivel=?,medida=?,responsavel=?,prazo=?,status=?,atualizado_em=datetime('now') WHERE id=?",
      d.obra_id, d.fase_id, d.frente_id, d.fator, d.evidencias, d.probabilidade, d.gravidade, n.pontuacao, n.nivel, d.medida, d.responsavel, d.prazo, d.status, id);
    audit(c.user, 'risco_editado', 'riscos', id, null, c.ip); return { ok: true, ...n };
  });
  r.delete('/api/riscos/:id', { auth: true, cap: 'risks.edit' }, (c) => {
    const id = Number(c.params.id); const old = get('SELECT * FROM riscos WHERE id=?', id); if (!old) throw notFound(); assertObra(c.user, old.obra_id);
    run('DELETE FROM riscos WHERE id=?', id); audit(c.user, 'risco_excluido', 'riscos', id, null, c.ip); return { ok: true };
  });

  // ---------- Plano de ação
  const aSchema = {
    obra_id: { t: 'int', req: true, min: 1 }, fase_id: { t: 'int', min: 1 }, frente_id: { t: 'int', min: 1 }, risco_id: { t: 'int', min: 1 },
    fator: { t: 'enum', req: true, values: FATORES }, evidencias: { t: 'str', max: 1000 }, medida: { t: 'str', req: true, min: 5, max: 800 },
    nivel_controle: { t: 'int', req: true, min: 1, max: 3 }, responsavel: { t: 'str', req: true, max: 120 }, prazo: { t: 'date', req: true },
    indicador: { t: 'str', req: true, max: 300 }, verificacao: { t: 'str', req: true, max: 300 }, status: { t: 'enum', values: STATUS_ACAO, def: 'pendente' },
  };
  const hist = (acaoId, user, de, para, nota) => run('INSERT INTO acao_historico(acao_id,usuario_id,usuario_nome,de,para,nota) VALUES(?,?,?,?,?,?)', acaoId, user.id, user.nome, de, para, nota);
  const checkRisco = (d) => { if (d.risco_id) { const rk = get('SELECT obra_id FROM riscos WHERE id=?', d.risco_id); if (!rk || rk.obra_id !== d.obra_id) throw bad('O risco vinculado não pertence a esta obra.', { risco_id: 'Inválido.' }); } };
  r.get('/api/acoes', { auth: true, cap: 'actions.view' }, (c) => {
    const { s, p } = scopeWhere(c.user, c.query, 'a');
    let extra = ''; if (c.query.status) { extra = ' AND a.status=?'; p.push(c.query.status); }
    return all(`SELECT a.*, o.nome obra_nome, o.demo, f.nome fase_nome, fr.nome frente_nome, (a.status IN ('pendente','em_andamento') AND a.prazo IS NOT NULL AND a.prazo<'${today()}') atrasada FROM acoes a ${J('a')} WHERE ${s}${extra} ORDER BY CASE a.status WHEN 'pendente' THEN 1 WHEN 'em_andamento' THEN 2 WHEN 'em_reavaliacao' THEN 3 ELSE 4 END, a.prazo`, ...p);
  });
  r.post('/api/acoes', { auth: true, cap: 'actions.edit' }, (c) => {
    const d = validate(c.body, aSchema); assertObra(c.user, d.obra_id); assertHierarquia(d.obra_id, d.fase_id, d.frente_id); checkRisco(d);
    const id = tx(() => {
      const res = run('INSERT INTO acoes(risco_id,obra_id,fase_id,frente_id,fator,evidencias,medida,nivel_controle,responsavel,prazo,indicador,verificacao,status,criado_por,concluida_em) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        d.risco_id, d.obra_id, d.fase_id, d.frente_id, d.fator, d.evidencias, d.medida, d.nivel_controle, d.responsavel, d.prazo, d.indicador, d.verificacao, d.status, c.user.id, d.status === 'concluida' ? today() : null);
      hist(res.lastInsertRowid, c.user, null, d.status, 'Ação registrada.');
      if (d.risco_id) run("UPDATE riscos SET status='medida_definida',atualizado_em=datetime('now') WHERE id=? AND status IN ('aberto','em_avaliacao')", d.risco_id);
      return Number(res.lastInsertRowid);
    });
    audit(c.user, 'acao_criada', 'acoes', id, d.fator, c.ip); return { id };
  });
  r.put('/api/acoes/:id', { auth: true, cap: 'actions.edit' }, (c) => {
    const id = Number(c.params.id); const old = get('SELECT * FROM acoes WHERE id=?', id); if (!old) throw notFound(); assertObra(c.user, old.obra_id);
    const d = validate(c.body, aSchema); assertObra(c.user, d.obra_id); assertHierarquia(d.obra_id, d.fase_id, d.frente_id); checkRisco(d);
    tx(() => {
      run("UPDATE acoes SET risco_id=?,obra_id=?,fase_id=?,frente_id=?,fator=?,evidencias=?,medida=?,nivel_controle=?,responsavel=?,prazo=?,indicador=?,verificacao=?,status=?,atualizado_em=datetime('now'),concluida_em=? WHERE id=?",
        d.risco_id, d.obra_id, d.fase_id, d.frente_id, d.fator, d.evidencias, d.medida, d.nivel_controle, d.responsavel, d.prazo, d.indicador, d.verificacao, d.status, d.status === 'concluida' ? (old.concluida_em || today()) : null, id);
      hist(id, c.user, old.status, d.status, old.status === d.status ? 'Dados do plano atualizados.' : (c.body.nota || 'Status alterado na edição.'));
    });
    return { ok: true };
  });
  r.patch('/api/acoes/:id/status', { auth: true, cap: 'actions.edit' }, (c) => {
    const id = Number(c.params.id); const old = get('SELECT * FROM acoes WHERE id=?', id); if (!old) throw notFound(); assertObra(c.user, old.obra_id);
    const d = validate(c.body, { status: { t: 'enum', req: true, values: STATUS_ACAO }, nota: { t: 'str', max: 400 } });
    tx(() => { run("UPDATE acoes SET status=?,atualizado_em=datetime('now'),concluida_em=? WHERE id=?", d.status, d.status === 'concluida' ? today() : d.status === 'em_reavaliacao' ? old.concluida_em : null, id); hist(id, c.user, old.status, d.status, d.nota); });
    audit(c.user, 'acao_status', 'acoes', id, `${old.status}->${d.status}`, c.ip); return { ok: true };
  });
  r.get('/api/acoes/:id/historico', { auth: true, cap: 'actions.view' }, (c) => {
    const id = Number(c.params.id); const a = get('SELECT * FROM acoes WHERE id=?', id); if (!a) throw notFound(); assertObra(c.user, a.obra_id);
    return all('SELECT id,usuario_nome,de,para,nota,criado_em FROM acao_historico WHERE acao_id=? ORDER BY id DESC', id);
  });
  r.get('/api/acoes/:id/eficacia', { auth: true, cap: 'actions.view' }, (c) => {
    const id = Number(c.params.id); const a = get('SELECT * FROM acoes WHERE id=?', id); if (!a) throw notFound(); assertObra(c.user, a.obra_id);
    return eficacia(a);
  });
  r.delete('/api/acoes/:id', { auth: true, cap: 'actions.delete' }, (c) => {
    const id = Number(c.params.id); const a = get('SELECT * FROM acoes WHERE id=?', id); if (!a) throw notFound(); assertObra(c.user, a.obra_id);
    run('DELETE FROM acoes WHERE id=?', id); audit(c.user, 'acao_excluida', 'acoes', id, null, c.ip); return { ok: true };
  });

  // ---------- Diário psicossocial (registros coletivos; nunca individuais)
  const dSchema = {
    obra_id: { t: 'int', req: true, min: 1 }, data: { t: 'date', req: true }, tipo: { t: 'enum', req: true, values: ['observacao', 'acao', 'resultado'] },
    titulo: { t: 'str', req: true, min: 3, max: 160 }, descricao: { t: 'str', max: 1000 }, fator: { t: 'enum', values: FATORES }, acao_id: { t: 'int', min: 1 }, responsavel: { t: 'str', max: 120 },
  };
  r.get('/api/diario', { auth: true, cap: 'diary.view' }, (c) => {
    const { s, p } = scopeWhere(c.user, c.query, 'd');
    return all(`SELECT d.*, o.nome obra_nome, o.demo, a.medida acao_medida, a.status acao_status FROM diario d LEFT JOIN obras o ON o.id=d.obra_id LEFT JOIN acoes a ON a.id=d.acao_id WHERE ${s} ORDER BY d.data DESC, d.id DESC`, ...p)
      .map((x) => ({ ...x, semana_num: isoWeek(x.semana).semana, semana_ano: isoWeek(x.semana).ano }));
  });
  const checkAcao = (d) => { if (d.acao_id) { const a = get('SELECT obra_id FROM acoes WHERE id=?', d.acao_id); if (!a || a.obra_id !== d.obra_id) throw bad('A ação vinculada não pertence a esta obra.', { acao_id: 'Inválida.' }); } };
  r.post('/api/diario', { auth: true, cap: 'diary.edit' }, (c) => {
    const d = validate(c.body, dSchema); assertObra(c.user, d.obra_id); checkAcao(d);
    const res = run('INSERT INTO diario(obra_id,data,semana,tipo,titulo,descricao,fator,acao_id,responsavel,criado_por) VALUES(?,?,?,?,?,?,?,?,?,?)', d.obra_id, d.data, mondayOf(d.data), d.tipo, d.titulo, d.descricao, d.fator, d.acao_id, d.responsavel, c.user.id);
    return { id: Number(res.lastInsertRowid) };
  });
  r.put('/api/diario/:id', { auth: true, cap: 'diary.edit' }, (c) => {
    const id = Number(c.params.id); const old = get('SELECT * FROM diario WHERE id=?', id); if (!old) throw notFound(); assertObra(c.user, old.obra_id);
    const d = validate(c.body, dSchema); assertObra(c.user, d.obra_id); checkAcao(d);
    run('UPDATE diario SET obra_id=?,data=?,semana=?,tipo=?,titulo=?,descricao=?,fator=?,acao_id=?,responsavel=? WHERE id=?', d.obra_id, d.data, mondayOf(d.data), d.tipo, d.titulo, d.descricao, d.fator, d.acao_id, d.responsavel, id);
    return { ok: true };
  });
  r.delete('/api/diario/:id', { auth: true, cap: 'diary.edit' }, (c) => {
    const id = Number(c.params.id); const old = get('SELECT * FROM diario WHERE id=?', id); if (!old) throw notFound(); assertObra(c.user, old.obra_id);
    run('DELETE FROM diario WHERE id=?', id); return { ok: true };
  });
}
