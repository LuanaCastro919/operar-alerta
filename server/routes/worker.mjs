import { all, get, run, tx } from '../lib/db.mjs';
import { conflict, bad } from '../lib/http.mjs';
import { validate } from '../lib/validate.mjs';
import { FATORES, MOTIVOS_DESLOCAMENTO, NIVEIS_CHECKIN } from '../lib/constants.mjs';
import { today, contextoDoTrabalhador, audit } from '../lib/util.mjs';

// Orientações automáticas por classificação. Não há diagnóstico nem juízo de aptidão.
export const RESULTADOS = {
  verde: {
    titulo: 'Você registrou que está bem hoje.',
    mensagem: 'Obrigado por participar. Seguir atento às pausas e ao apoio da equipe ajuda a manter um bom dia de trabalho.',
    conteudos: ['Pílula de 1 minuto: respiração rápida', 'Conteúdo preventivo: pausas e hidratação no canteiro', 'Cartilha do trabalhador'],
    pilula: 1, procurarResponsavel: false,
  },
  amarelo: {
    titulo: 'Você registrou algumas dificuldades hoje.',
    mensagem: 'Algumas pausas curtas podem ajudar. Que tal escolher uma das sugestões abaixo antes de retomar a atividade?',
    conteudos: ['Pausa curta e alongamento', 'Respiração guiada de 2 minutos', 'Hidratação', 'Descompressão de 3 minutos'],
    pilula: 3, procurarResponsavel: false,
  },
  vermelho: {
    titulo: 'Você registrou que está muito sobrecarregado(a).',
    mensagem: 'Procure o responsável definido pela empresa e conte como está o seu dia, especialmente antes de atividades de risco. Você também pode acessar o canal de apoio.',
    conteudos: ['Falar com o responsável (encarregado, técnico de segurança ou SST)', 'Canal de apoio da empresa', 'Pílula de 5 minutos: relaxamento guiado'],
    pilula: 5, procurarResponsavel: true,
  },
};
const AVISO = 'Este resultado é um sinal preventivo. Ele não é diagnóstico, não indica aptidão ou inaptidão para o trabalho e não substitui avaliação de profissional habilitado.';

export default function (r) {
  const W = { auth: true, cap: 'worker.area' };

  r.get('/api/worker/home', W, (c) => {
    const ctx = contextoDoTrabalhador(c.user);
    const d = today();
    const confirm = get('SELECT confirmado,motivo,observacao FROM contexto_confirmacoes WHERE user_id=? AND data=?', c.user.id, d);
    const chk = get('SELECT id,nivel FROM checkins WHERE user_id=? AND data=?', c.user.id, d);
    const sup = all('SELECT nome,descricao,contato FROM canais_apoio WHERE obra_id IS NULL OR obra_id=? ORDER BY ordem', ctx?.obra_id ?? -1);
    return {
      nome: c.user.nome, contexto: ctx, data: d,
      confirmacao: confirm ? { confirmado: !!confirm.confirmado, motivo: confirm.motivo } : null,
      checkinHoje: chk ? { id: chk.id, nivel: chk.nivel, resultado: RESULTADOS[chk.nivel], aviso: AVISO } : null,
      canais: sup,
    };
  });

  r.post('/api/worker/context', W, (c) => {
    const d = validate(c.body, { confirmado: { t: 'bool', req: true }, motivo: { t: 'enum', values: MOTIVOS_DESLOCAMENTO }, observacao: { t: 'str', max: 300 } });
    if (c.body.confirmado === false && !d.motivo) throw bad('Selecione o motivo da divergência.', { motivo: 'Obrigatório.' });
    if (get('SELECT id FROM checkins WHERE user_id=? AND data=?', c.user.id, today())) throw conflict('O check-in de hoje já foi registrado; o contexto não pode mais ser alterado.');
    run(`INSERT INTO contexto_confirmacoes(user_id,data,equipe_id,confirmado,motivo,observacao) VALUES(?,?,?,?,?,?)
         ON CONFLICT(user_id,data) DO UPDATE SET confirmado=excluded.confirmado,motivo=excluded.motivo,observacao=excluded.observacao`,
      c.user.id, today(), c.user.equipe_id, +d.confirmado, d.confirmado ? null : d.motivo, d.confirmado ? null : d.observacao);
    return { ok: true };
  });

  r.post('/api/worker/checkin', W, (c) => {
    const d = validate(c.body, {
      nivel: { t: 'enum', req: true, values: NIVEIS_CHECKIN },
      fatores: { t: 'arr', values: FATORES, maxItems: 3 }, observacoes: { t: 'str', max: 500 },
    });
    if (d.nivel !== 'verde' && d.fatores.length === 0) throw bad('Selecione ao menos um fator que afetou o seu dia (até três).', { fatores: 'Selecione de 1 a 3 fatores.' });
    const ctx = contextoDoTrabalhador(c.user);
    if (!ctx) throw bad('Seu cadastro não está vinculado a uma equipe. Procure o administrador da obra.');
    const dia = today();
    const ja = get('SELECT id,nivel FROM checkins WHERE user_id=? AND data=?', c.user.id, dia);
    if (ja) throw conflict('Você já fez o check-in de hoje. Obrigado!', { nivel: ja.nivel, resultado: RESULTADOS[ja.nivel], aviso: AVISO });
    const conf = get('SELECT confirmado,motivo FROM contexto_confirmacoes WHERE user_id=? AND data=?', c.user.id, dia);
    const diverge = conf && !conf.confirmado ? 1 : 0;
    const id = tx(() => {
      const res = run('INSERT INTO checkins(user_id,obra_id,fase_id,frente_id,equipe_id,data,nivel,observacoes,divergente,motivo_divergencia) VALUES(?,?,?,?,?,?,?,?,?,?)',
        c.user.id, ctx.obra_id, ctx.fase_id, ctx.frente_id, ctx.equipe_id, dia, d.nivel, d.observacoes, diverge, diverge ? conf.motivo : null);
      for (const f of d.fatores) run('INSERT INTO checkin_fatores(checkin_id,fator) VALUES(?,?)', res.lastInsertRowid, f);
      return Number(res.lastInsertRowid);
    });
    audit(c.user, 'checkin', 'checkins', id, null, c.ip); // nenhum conteúdo da resposta vai para a auditoria
    return { id, nivel: d.nivel, resultado: RESULTADOS[d.nivel], aviso: AVISO };
  });

  // Histórico individual: visível somente ao próprio trabalhador
  r.get('/api/worker/checkins', W, (c) => {
    const rows = all('SELECT id,data,nivel,observacoes FROM checkins WHERE user_id=? ORDER BY data DESC LIMIT 60', c.user.id);
    return rows.map((x) => ({ ...x, fatores: all('SELECT fator FROM checkin_fatores WHERE checkin_id=?', x.id).map((f) => f.fator) }));
  });
}
