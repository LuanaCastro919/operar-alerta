// Dados iniciais. Tudo que é fictício recebe demo=1 e é exibido com o aviso:
// "DADOS DEMONSTRATIVOS — NÃO REPRESENTAM UMA OBRA REAL."
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openDb, get, run, tx } from './lib/db.mjs';
import { hashPassword } from './lib/security.mjs';
import { today, addDays, mondayOf } from './lib/util.mjs';
import { gerarDds } from './lib/dds-templates.mjs';
import { nivelRisco } from './lib/constants.mjs';

export const DEMO_PASSWORD = 'Demo@2026';
export const DEMO_ACCOUNTS = [
  ['trabalhador@operaralerta.demo', 'Trabalhador (Equipe Estrutura)', 'trabalhador'], ['tecnico@operaralerta.demo', 'Técnico de Segurança (demo)', 'tecnico'],
  ['sst@operaralerta.demo', 'SST/SESMT (demo)', 'sst'], ['cipa@operaralerta.demo', 'Membro da CIPA (demo)', 'cipa'],
  ['gestor@operaralerta.demo', 'Gestor de Obras (demo)', 'gestor'], ['admin@operaralerta.demo', 'Administrador (demo)', 'admin'],
];

const BIB = [
  ['NR-1', 'NR-1 e o gerenciamento de riscos ocupacionais', 'O capítulo 1.5 da NR-1 inclui expressamente os fatores de risco psicossocial relacionados ao trabalho no GRO.', 'A cartilha técnica registra que, segundo a redação vigente do capítulo 1.5 da NR-1 (Portaria MTE nº 1.419/2024), a vigência teve início em 26 de maio de 2026 (prorrogada pela Portaria MTE nº 765/2025). O MTE destaca que o gerenciamento segue as mesmas etapas dos demais riscos (identificar, avaliar, classificar e prevenir), com abordagem multidisciplinar, observação das condições de trabalho, consulta à percepção dos trabalhadores e sua participação. Material educativo: consulte sempre o texto legal vigente.', 'Cartilha Técnica OPERAR ALERTA v3, seção 3'],
  ['NR-1', 'Linha do tempo: da NR-1 aos riscos psicossociais', 'Marcos normativos que levaram à inclusão dos fatores psicossociais no GRO.', 'A seção 3.3 da cartilha reúne os marcos normativos em quadro de consulta. Use-o para contextualizar o tema em treinamentos de gestão, SESMT e CIPA.', 'Cartilha Técnica OPERAR ALERTA v3, seção 3.3'],
  ['GRO/PGR', 'GRO e PGR: o que são e como se conectam', 'O GRO é a estrutura contínua de prevenção; o PGR a materializa em documentos e ações.', 'O PGR inclui, no mínimo, o Inventário de Riscos Ocupacionais e o Plano de Ação. Etapas: identificar perigos (inclusive psicossociais), avaliar e classificar riscos, adotar medidas de prevenção (priorizando a organização do trabalho) e acompanhar a eficácia, com indicadores, responsáveis e prazos. No OPERAR ALERTA, a Matriz de Riscos e o Plano de Ação organizam esse fluxo.', 'Cartilha Técnica OPERAR ALERTA v3, seções 3, 15 e 17'],
  ['GRO/PGR', 'Ciclo de ação: identificar, avaliar, intervir, acompanhar e verificar', 'O ciclo que guia o uso da plataforma.', 'Se a verificação mostrar que a medida não funcionou, o ciclo recomeça. Na plataforma: check-ins (identificar) → matriz (analisar) → plano de ação (intervir) → diário e indicadores (acompanhar) → reavaliação.', 'Cartilha Técnica OPERAR ALERTA v3, seção 15'],
  ['Riscos psicossociais', 'O que são riscos psicossociais', 'Fatores ligados à organização, às condições e às relações de trabalho.', 'Exemplos para observação: pressão excessiva por metas e prazos; jornadas e ritmos que favorecem a fadiga; falta de clareza sobre tarefas; comunicação deficiente; conflitos; assédio; baixa autonomia ou pouco suporte social; isolamento em obras distantes; sobrecarga de informação. A fonte do risco está na organização do trabalho, não no "ponto fraco" do trabalhador.', 'Cartilha Técnica OPERAR ALERTA v3, seção 2'],
  ['Riscos psicossociais', 'Matriz: da falha organizacional ao risco psicossocial', 'Liga falha organizacional, fator de risco, sinal observável e medida de controle.', 'Exemplo: cronograma sem folga e metas só de produção → excesso de demandas → horas extras e pausas suprimidas → fadiga e erro → nível 1: replanejar frentes e proteger as pausas. Os sinais indicam onde investigar, não provam causa isoladamente.', 'Cartilha Técnica OPERAR ALERTA v3, seção 8'],
  ['Saúde mental', 'Indicador não é diagnóstico', 'Limites do uso de indicadores e dos check-ins.', 'A cartilha trata de condições e organização do trabalho. Não diagnostica transtornos mentais, não avalia a saúde de nenhum trabalhador e não substitui o cuidado de profissionais de saúde. Nenhum indicador deve ser usado para rotular, selecionar ou excluir pessoas.', 'Cartilha Técnica OPERAR ALERTA v3, apresentação e seção 8'],
  ['Saúde mental', 'Pílulas de autocuidado', 'Pausas rápidas de 1, 2, 3 e 5 minutos.', 'A plataforma oferece respiração rápida (1 min), descompressão (2 min), redução de tensão (3 min) e relaxamento guiado (5 min), acionadas conforme o resultado do check-in.', 'Projeto MVP OPERAR ALERTA, seção 9'],
  ['Construção civil', 'Por que falar de saúde mental no canteiro?', 'Frentes que mudam, prazos, intempéries e isolamento geram desgaste físico e mental.', 'Segurança não se faz apenas com EPIs, mas também com uma mente atenta e descansada. Pressão excessiva, jornadas prolongadas, falhas de comunicação e falta de suporte social também precisam ser percebidos e tratados em abordagem preventiva.', 'Cartilha Técnica OPERAR ALERTA v3, seção 1'],
  ['SST', 'Prevenção antecipatória', 'Agir nos primeiros elos da cadeia, antes do acidente.', 'Cadeia: pressão por produtividade → redução de pausas → fadiga → queda de atenção → erro/quase-acidente → acidente ou afastamento. A intervenção é mais eficaz nos primeiros estágios. Não se pretende prever quem vai adoecer.', 'Cartilha Técnica OPERAR ALERTA v3, seção 8'],
  ['SST', 'Medidas de controle em três níveis', 'Organização do trabalho; informação e canteiro; suporte e liderança.', 'Nível 1: ritmo, jornada, pausas, metas, equipe. Nível 2: sinalização clara, instruções simples, comunicação de mudanças, DDS participativo. Nível 3: capacitação de lideranças, canais seguros, identificação precoce de sinais e enfrentamento do assédio. Priorize medidas que atuam na origem.', 'Cartilha Técnica OPERAR ALERTA v3, seção 16'],
  ['CIPA', 'Módulo CIPA: o que a CIPA pode observar', 'Participação dos trabalhadores e escuta no dia a dia.', 'A CIPA leva a escuta dos trabalhadores à gestão, participa de inspeções e acompanha indicadores consolidados. Na plataforma, o perfil CIPA consulta indicadores coletivos, matriz e planos e registra acontecimentos no Diário Psicossocial.', 'Cartilha Técnica OPERAR ALERTA v3, seção 11'],
  ['SESMT', 'Painel de monitoramento psicossocial', 'Indicadores reativos e preventivos.', 'Reativos: afastamentos, acidentes, doenças relacionadas ao trabalho, absenteísmo, turnover. Preventivos: participação no DDS, riscos comunicados, quase-acidentes analisados, ações do PGR concluídas, percepção dos trabalhadores. Indicador não substitui investigação.', 'Cartilha Técnica OPERAR ALERTA v3, seção 12'],
  ['DDS', 'DDS: de fala obrigatória a momento de escuta', 'Modelos tradicional, participativo, gamificado e orientado por dados.', 'Roteiro de 5 a 10 minutos: tema, perigo principal, fator psicossocial, pergunta à equipe ("O que pode dificultar este trabalho hoje?"), uma medida preventiva e canal para comunicar. Registre a participação para alimentar o painel do SESMT.', 'Cartilha Técnica OPERAR ALERTA v3, seção 13'],
  ['Materiais educativos', 'Cartilha Técnica OPERAR ALERTA', 'NR-1, Riscos Psicossociais e Saúde Mental na Construção Civil.', 'Projeto Integrador I do Curso Técnico em Segurança do Trabalho (Turma B), Escola Técnica Estadual Professor Agamenon Magalhães, sob orientação do Prof. M.Sc Bruno Almeida. Acesse a página "Cartilha" para o material completo.', 'Cartilha Técnica OPERAR ALERTA v3'],
  ['Materiais educativos', 'Ficha de observação e checklist rápido do canteiro', 'Instrumentos de campo para TST, CIPA e SESMT.', 'A ficha de observação (seção 20) e o checklist rápido (seção 21) apoiam o registro de sinais sem citar diagnósticos nem rotular pessoas.', 'Cartilha Técnica OPERAR ALERTA v3, seções 20 e 21'],
];

export function seedBase() {
  tx(() => {
    run("INSERT OR IGNORE INTO config(chave,valor) VALUES('min_grupo','5')");
    BIB.forEach((b, i) => run('INSERT INTO biblioteca(categoria,titulo,descricao,conteudo,fonte,ordem) VALUES(?,?,?,?,?,?)', b[0], b[1], b[2], b[3], b[4], i));
    run("INSERT INTO canais_apoio(obra_id,nome,descricao,contato,ordem) VALUES(NULL,'Responsável pela sua equipe','Encarregado, mestre ou técnico de segurança da sua frente de trabalho.','Procure pessoalmente, preferencialmente antes de atividades de risco.',1)");
    run("INSERT INTO canais_apoio(obra_id,nome,descricao,contato,ordem) VALUES(NULL,'SST / SESMT da empresa','Equipe de Segurança e Saúde no Trabalho.','Contato definido pela empresa.',2)");
    if (process.env.SEED_DEMO === 'false' && !get('SELECT id FROM users LIMIT 1')) {
      const pw = process.env.INITIAL_ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
      run("INSERT INTO users(email,nome,senha_hash,role) VALUES('admin@operaralerta.local','Administrador',?,'admin')", hashPassword(pw));
      console.log(`\n>>> Administrador inicial criado: admin@operaralerta.local | senha: ${pw}\n>>> Altere a senha após o primeiro acesso.\n`);
    }
  });
}

function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const NOMES = ['Anderson', 'Beatriz', 'Carlos', 'Daniela', 'Edson', 'Fernanda', 'Gilberto', 'Helena', 'Ivan', 'Jéssica', 'Kleber', 'Luciana', 'Marcos', 'Natália', 'Otávio', 'Patrícia', 'Rafael', 'Sandra', 'Thiago', 'Vanessa', 'Wellington', 'Yasmin', 'Adriano', 'Bruna', 'Cícero', 'Débora', 'Everton', 'Flávia', 'Gustavo', 'Heloísa'];
const SOBRE = ['Almeida', 'Barbosa', 'Cavalcanti', 'Duarte', 'Ferreira', 'Gomes', 'Lima', 'Moura', 'Nascimento', 'Oliveira', 'Pereira', 'Queiroz', 'Ribeiro', 'Santos', 'Tavares'];
const FUNCOES = { Fundação: ['Servente', 'Armador', 'Operador de máquinas'], Estrutura: ['Carpinteiro', 'Armador', 'Pedreiro'], Alvenaria: ['Pedreiro', 'Servente'], Instalações: ['Encanador', 'Eletricista', 'Ajudante'], Acabamento: ['Pintor', 'Azulejista', 'Gesseiro'], Apoio: ['Auxiliar'] };

// perfis: probabilidade de "atenção" e pesos de fatores por fase (dados ilustrativos)
const PERFIS = {
  Fundação: { a: 0.36, slope: 0, f: { 'Ritmo intenso': 5, Fadiga: 5, 'Falta de pausas': 2, Sobrecarga: 1, Outros: 0.5 } },
  Estrutura: { a: 0.5, slope: 0.004, f: { 'Pressão por prazos': 5, Sobrecarga: 5, 'Ritmo intenso': 2, Fadiga: 2, 'Falta de materiais': 1, Outros: 0.5 } },
  Alvenaria: { a: 0.42, slope: 0, f: { 'Falhas de comunicação': 6, 'Mudanças nas atividades': 2, Retrabalho: 2, 'Ritmo intenso': 1, Outros: 0.5 }, melhora: { semana: 6, fator: 'Falhas de comunicação', mult: 0.35, ganho: 0.14 } },
  Instalações: { a: 0.45, slope: 0, f: { Conflitos: 6, 'Falta de materiais': 2, 'Falhas de comunicação': 2, 'Falta de apoio': 1, Outros: 0.5 }, melhora: { semana: 8, fator: 'Conflitos', mult: 0.4, ganho: 0.1 } },
  Acabamento: { a: 0.52, slope: 0.006, f: { Retrabalho: 5, Sobrecarga: 4, 'Pressão por prazos': 2, 'Falta de pausas': 1, Outros: 0.5 } },
  Apoio: { a: 0.4, slope: 0, f: { 'Falta de apoio': 3, Sobrecarga: 2, Fadiga: 2 } },
};

function pick(r, weights) { const e = Object.entries(weights); let t = e.reduce((s, x) => s + x[1], 0) * r(); for (const [k, w] of e) { t -= w; if (t <= 0) return k; } return e[0][0]; }

export function seedDemo() {
  const R = rng(20261207); const t = today(); const hash = hashPassword(DEMO_PASSWORD);
  tx(() => {
    const users = {};
    for (const [email, nome, role] of DEMO_ACCOUNTS) if (role !== 'trabalhador') users[role] = Number(run('INSERT INTO users(email,nome,senha_hash,role,funcao,demo) VALUES(?,?,?,?,?,1)', email, nome, hash, role, 'Conta demonstrativa').lastInsertRowid);
    const mkObra = (nome, end, resp, estrutura, semanas, partic) => {
      const oid = Number(run("INSERT INTO obras(nome,endereco,status,responsavel_id,demo) VALUES(?,?,?,?,1)", nome, end, 'ativa', resp).lastInsertRowid);
      const equipes = []; let wcount = 0;
      estrutura.forEach((fs, fi) => {
        const fid = Number(run('INSERT INTO fases(obra_id,nome,ordem) VALUES(?,?,?)', oid, fs.nome, fi + 1).lastInsertRowid);
        fs.frentes.forEach((fr) => {
          const frid = Number(run('INSERT INTO frentes(fase_id,nome) VALUES(?,?)', fid, fr.nome).lastInsertRowid);
          fr.equipes.forEach((eq) => {
            const eid = Number(run('INSERT INTO equipes(frente_id,nome,responsavel_id) VALUES(?,?,?)', frid, eq.nome, users.tecnico).lastInsertRowid);
            const ws = [];
            for (let i = 0; i < eq.n; i++) {
              const idx = oid * 100 + wcount++; const nome2 = `${NOMES[idx % NOMES.length]} ${SOBRE[(idx * 7 + 3) % SOBRE.length]}`;
              const first = oid === 1 && fs.nome === 'Estrutura' && fr === fs.frentes[0] && i === 0;
              const email = first ? 'trabalhador@operaralerta.demo' : `trab${oid}${String(wcount).padStart(2, '0')}@operaralerta.demo`;
              const fl = FUNCOES[eq.perfil || fs.nome]; const uid = Number(run("INSERT INTO users(email,nome,senha_hash,role,equipe_id,funcao,demo) VALUES(?,?,?,'trabalhador',?,?,1)", email, first ? 'João Pereira (demo)' : nome2, hash, eid, fl[i % fl.length]).lastInsertRowid);
              ws.push(uid);
            }
            equipes.push({ oid, fid, frid, eid, fase: fs.nome, perfil: eq.perfil || fs.nome, ws });
          });
        });
      });
      // check-ins demonstrativos (até ontem)
      const inicio = addDays(t, -7 * semanas);
      for (let d = inicio; d < t; d = addDays(d, 1)) {
        const wd = new Date(d + 'T12:00:00Z').getUTCDay(); if (wd === 0 || wd === 6) continue;
        const wk = Math.floor((new Date(d) - new Date(inicio)) / (7 * 86400000));
        for (const e of equipes) {
          const pf = PERFIS[e.perfil]; let a = pf.a + pf.slope * wk; let fw = { ...pf.f };
          if (pf.melhora && wk >= pf.melhora.semana) { a -= pf.melhora.ganho; fw[pf.melhora.fator] *= pf.melhora.mult; }
          for (const uid of e.ws) {
            if (R() > partic) continue;
            const att = R() < Math.max(0.05, Math.min(0.85, a));
            const nivel = !att ? 'verde' : R() < 0.22 ? 'vermelho' : 'amarelo';
            const div = R() < 0.03 ? 1 : 0; const mot = div ? ['Fui deslocado temporariamente', 'Estou apoiando outra equipe', 'Houve mudança de atividade'][Math.floor(R() * 3)] : null;
            const obs = att && R() < 0.12 ? ['Dia puxado, muita demanda.', 'Faltou informação sobre a tarefa.', 'Equipe reduzida hoje.'][Math.floor(R() * 3)] : null;
            const cid = Number(run('INSERT INTO checkins(user_id,obra_id,fase_id,frente_id,equipe_id,data,nivel,observacoes,divergente,motivo_divergencia) VALUES(?,?,?,?,?,?,?,?,?,?)', uid, e.oid, e.fid, e.frid, e.eid, d, nivel, obs, div, mot).lastInsertRowid);
            if (att) { const n = 1 + (R() < 0.55 ? 1 : 0) + (R() < 0.2 ? 1 : 0); const w2 = { ...fw }; for (let i = 0; i < n; i++) { const f = pick(R, w2); delete w2[f]; run('INSERT INTO checkin_fatores(checkin_id,fator) VALUES(?,?)', cid, f); if (!Object.keys(w2).length) break; } }
          }
        }
      }
      return { oid, fases: Object.fromEntries(equipes.map((e) => [e.fase, { fid: e.fid, frid: e.frid }])) };
    };

    const bv = mkObra('Residencial Boa Vista', 'Endereço fictício — DADOS DEMONSTRATIVOS', users.gestor, [
      { nome: 'Fundação', frentes: [{ nome: 'Escavação e estacas', equipes: [{ nome: 'Equipe Fundação 1', n: 6 }] }, { nome: 'Blocos e baldrames', equipes: [{ nome: 'Equipe Fundação 2', n: 6 }] }] },
      { nome: 'Estrutura', frentes: [{ nome: 'Formas e armação', equipes: [{ nome: 'Equipe Estrutura 1', n: 6 }] }, { nome: 'Concretagem', equipes: [{ nome: 'Equipe Estrutura 2', n: 6 }] }] },
      { nome: 'Alvenaria', frentes: [{ nome: 'Elevação de paredes', equipes: [{ nome: 'Equipe Alvenaria 1', n: 6 }] }, { nome: 'Encunhamento e vergas', equipes: [{ nome: 'Equipe Alvenaria 2', n: 6 }] }] },
      { nome: 'Instalações', frentes: [{ nome: 'Hidrossanitárias', equipes: [{ nome: 'Equipe Hidráulica', n: 6 }] }, { nome: 'Elétricas', equipes: [{ nome: 'Equipe Elétrica', n: 6 }] }] },
      { nome: 'Acabamento', frentes: [{ nome: 'Revestimentos', equipes: [{ nome: 'Equipe Revestimento', n: 6 }] }, { nome: 'Pintura', equipes: [{ nome: 'Equipe Pintura', n: 6 }, { nome: 'Equipe de Apoio (3 pessoas)', n: 3, perfil: 'Apoio' }] }] },
    ], 10, 0.78);
    const pc = mkObra('Edifício Comercial Pátio Central', 'Endereço fictício — DADOS DEMONSTRATIVOS', users.gestor, [
      { nome: 'Estrutura', frentes: [{ nome: 'Lajes e pilares', equipes: [{ nome: 'Equipe Estrutura A', n: 6 }] }] },
      { nome: 'Alvenaria', frentes: [{ nome: 'Vedações', equipes: [{ nome: 'Equipe Alvenaria A', n: 6 }] }] },
      { nome: 'Acabamento', frentes: [{ nome: 'Forros e pisos', equipes: [{ nome: 'Equipe Acabamento A', n: 6 }] }] },
    ], 8, 0.7);

    // vincula o trabalhador demonstrativo a "Equipe Estrutura 1" (primeiro da lista já recebeu o e-mail)
    run("INSERT INTO canais_apoio(obra_id,nome,descricao,contato,ordem) VALUES(?,?,?,?,0)", bv.oid, 'Canal de apoio da obra (DEMONSTRATIVO)', 'Canal fictício para demonstração. A empresa deve definir o canal real.', '(00) 0000-0000 — número fictício');
    const mk = (obra, fase, fator, p, g, ev, medida, resp, prazo, status) => { const n = nivelRisco(p, g); return Number(run('INSERT INTO riscos(obra_id,fase_id,frente_id,fator,evidencias,probabilidade,gravidade,pontuacao,nivel,medida,responsavel,prazo,status,criado_por) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)', obra.oid, obra.fases[fase].fid, null, fator, ev, p, g, n.pontuacao, n.nivel, medida, resp, prazo, status, users.tecnico).lastInsertRowid); };
    const rk = {
      fund: mk(bv, 'Fundação', 'Fadiga', 4, 4, 'Check-ins com fadiga e ritmo intenso recorrentes na fase; relatos de pausas curtas.', 'Revezamento em atividades de escavação e pausas programadas.', 'Gestão da obra', addDays(t, 7), 'medida_definida'),
      estP: mk(bv, 'Estrutura', 'Pressão por prazos', 4, 3, 'Aumento de citações de pressão por prazo nas últimas semanas.', 'Replanejar frentes e proteger as pausas.', 'Engenharia', addDays(t, 10), 'medida_definida'),
      estS: mk(bv, 'Estrutura', 'Sobrecarga', 4, 4, 'Equipe de armação abaixo do necessário; horas extras recorrentes.', 'Dimensionar a equipe de armação.', 'Gestão da obra', addDays(t, -5), 'medida_definida'),
      alv: mk(bv, 'Alvenaria', 'Falhas de comunicação', 3, 3, 'Ordens divergentes entre encarregado e subempreiteira.', 'Reunião semanal de alinhamento entre equipes e DDS participativo.', 'SST', addDays(t, -40), 'monitorando'),
      ins: mk(bv, 'Instalações', 'Conflitos', 3, 3, 'Discussões entre equipes de hidráulica e elétrica pela mesma frente.', 'Definir cadeia de comando e sequenciamento entre hidráulica e elétrica.', 'SST', addDays(t, -25), 'monitorando'),
      acR: mk(bv, 'Acabamento', 'Retrabalho', 3, 4, 'Retrabalho de revestimento relatado por equipes de pintura e revestimento.', 'Capacitar liderança em gestão respeitosa e escuta.', 'RH / Gestão', addDays(t, 30), 'em_avaliacao'),
      acS: mk(bv, 'Acabamento', 'Sobrecarga', 4, 4, 'Horas extras frequentes na frente de acabamento.', 'Revisar o planejamento e redistribuir equipe.', 'Engenharia / Gestão', addDays(t, 14), 'medida_definida'),
    };
    const ac = (o, risco, fase, fator, ev, medida, nivel, resp, prazo, ind, ver, status, concl) => {
      const id = Number(run('INSERT INTO acoes(risco_id,obra_id,fase_id,fator,evidencias,medida,nivel_controle,responsavel,prazo,indicador,verificacao,status,criado_por,criado_em,atualizado_em,concluida_em) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        risco, o.oid, o.fases[fase].fid, fator, ev, medida, nivel, resp, prazo, ind, ver, status, users.sst, `${addDays(t, concl ? -45 : -12)} 09:00:00`, `${concl ? addDays(t, concl) : addDays(t, -3)} 09:00:00`, concl ? addDays(t, concl) : null).lastInsertRowid);
      run('INSERT INTO acao_historico(acao_id,usuario_id,usuario_nome,de,para,nota,criado_em) VALUES(?,?,?,?,?,?,?)', id, users.sst, 'SST/SESMT (demo)', null, 'pendente', 'Ação registrada.', `${addDays(t, concl ? -45 : -12)} 09:00:00`);
      if (status !== 'pendente') run('INSERT INTO acao_historico(acao_id,usuario_id,usuario_nome,de,para,nota,criado_em) VALUES(?,?,?,?,?,?,?)', id, users.sst, 'SST/SESMT (demo)', 'pendente', status === 'concluida' || status === 'em_reavaliacao' ? 'concluida' : status, 'Atualização de status.', `${concl ? addDays(t, concl) : addDays(t, -3)} 09:00:00`);
      if (status === 'em_reavaliacao') run('INSERT INTO acao_historico(acao_id,usuario_id,usuario_nome,de,para,nota,criado_em) VALUES(?,?,?,?,?,?,?)', id, users.sst, 'SST/SESMT (demo)', 'concluida', 'em_reavaliacao', 'Aguardando 4 semanas para reavaliar o indicador.', `${addDays(t, -10)} 09:00:00`);
      return id;
    };
    const a2 = ac(bv, rk.alv, 'Alvenaria', 'Falhas de comunicação', 'Ordens divergentes entre encarregado e subempreiteira; retrabalho.', 'Reunião semanal de alinhamento entre equipes e DDS participativo.', 2, 'SST', addDays(t, -40), 'Citações de "Falhas de comunicação" nos check-ins da fase', 'Comparar 4 semanas antes e depois no Mapa Psicossocial', 'concluida', -36);
    const a3 = ac(bv, rk.ins, 'Instalações', 'Conflitos', 'Discussões na frente de serviço entre hidráulica e elétrica.', 'Definir cadeia de comando e quadro de sequenciamento entre hidráulica e elétrica.', 2, 'SST', addDays(t, -25), 'Citações de "Conflitos" nos check-ins da fase', 'Reavaliar em reunião do SESMT/CIPA', 'em_reavaliacao', -21);
    ac(bv, rk.acS, 'Acabamento', 'Sobrecarga', 'Horas extras frequentes na frente de acabamento.', 'Revisar o planejamento e redistribuir equipe.', 1, 'Engenharia / Gestão', addDays(t, 14), 'Horas extras por semana; quase-acidentes', 'Reavaliar em reunião do SESMT/CIPA', 'em_andamento');
    ac(bv, rk.estP, 'Estrutura', 'Pressão por prazos', 'Aumento de citações de pressão por prazo.', 'Replanejar frentes e proteger as pausas.', 1, 'Engenharia', addDays(t, 10), 'Citações de "Pressão por prazos" nos check-ins', 'Indicador semanal no dashboard', 'pendente');
    ac(bv, rk.estS, 'Estrutura', 'Sobrecarga', 'Equipe de armação abaixo do necessário.', 'Dimensionar a equipe de armação.', 1, 'Gestão da obra', addDays(t, -5), 'Citações de "Sobrecarga" na fase', 'Conferência do efetivo em reunião semanal', 'pendente');
    ac(bv, rk.fund, 'Fundação', 'Fadiga', 'Fadiga e ritmo intenso recorrentes.', 'Revezamento em atividades de escavação e pausas programadas.', 1, 'Gestão da obra', addDays(t, 7), 'Citações de "Fadiga" na fase', 'Inspeção de pausas pelo técnico de segurança', 'em_andamento');
    ac(bv, rk.acR, 'Acabamento', 'Retrabalho', 'Retrabalho relatado em pintura e revestimento.', 'Capacitar liderança em gestão respeitosa e escuta.', 3, 'RH / Gestão', addDays(t, 30), 'Citações de "Retrabalho" na fase', 'Lista de presença e reavaliação do indicador', 'pendente');
    const pRk = Number(run("INSERT INTO riscos(obra_id,fase_id,fator,evidencias,probabilidade,gravidade,pontuacao,nivel,medida,responsavel,prazo,status,criado_por) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)", pc.oid, pc.fases['Acabamento'].fid, 'Falta de apoio', 'Registros de falta de apoio em acabamento.', 3, 3, 9, 'Moderado', 'Acompanhamento de liderança em campo.', 'Gestão da obra', addDays(t, 20), 'em_avaliacao', users.tecnico).lastInsertRowid);
    ac(pc, pRk, 'Acabamento', 'Falta de apoio', 'Registros de falta de apoio.', 'Acompanhamento de liderança em campo e DDS de trabalho em equipe.', 3, 'Gestão da obra', addDays(t, 20), 'Citações de "Falta de apoio" na fase', 'Reavaliar em 30 dias', 'em_andamento');

    const dia = (w, dow = 2) => addDays(mondayOf(addDays(t, -7 * w)), dow);
    const dr = (o, data, tipo, titulo, desc, fator, acao, resp) => run('INSERT INTO diario(obra_id,data,semana,tipo,titulo,descricao,fator,acao_id,responsavel,criado_por) VALUES(?,?,?,?,?,?,?,?,?,?)', o, data, mondayOf(data), tipo, titulo, desc, fator, acao, resp, users.sst);
    dr(bv.oid, dia(6), 'observacao', 'Aumento de relatos de pressão por prazo', 'Observado na fase de Estrutura nos check-ins coletivos.', 'Pressão por prazos', null, 'SST');
    dr(bv.oid, dia(6, 3), 'observacao', 'Aumento de registros de retrabalho', 'Concentrado na fase de Acabamento.', 'Retrabalho', null, 'SST');
    dr(bv.oid, dia(5), 'acao', 'Reunião de alinhamento entre equipes', 'Alvenaria e subempreiteira alinharam sequência e responsáveis por ordem de serviço.', 'Falhas de comunicação', a2, 'SST');
    dr(bv.oid, dia(3), 'resultado', 'Redução de falhas de comunicação após intervenção', 'Queda na citação do fator nos check-ins da fase de Alvenaria.', 'Falhas de comunicação', a2, 'SST');
    dr(bv.oid, dia(2), 'observacao', 'Conflitos entre equipes de instalações levados ao SESMT/CIPA', 'Sobreposição de frentes entre hidráulica e elétrica.', 'Conflitos', null, 'CIPA');
    dr(bv.oid, dia(1), 'acao', 'Sequenciamento hidráulica × elétrica definido', 'Quadro de sequenciamento afixado na frente de serviço.', 'Conflitos', a3, 'SST');
    dr(bv.oid, dia(0, 0), 'resultado', 'Redução de conflitos após intervenção', 'Menos citações de conflitos nas últimas semanas (ver Mapa Psicossocial).', 'Conflitos', a3, 'SST');

    for (const tema of ['Fadiga', 'Comunicação', 'Pressão por produtividade']) { const g = gerarDds(tema); run('INSERT INTO dds(tema,titulo,objetivo,mensagem,pergunta,orientacao,fechamento,criado_por) VALUES(?,?,?,?,?,?,?,?)', tema, g.titulo, g.objetivo, g.mensagem, g.pergunta, g.orientacao, g.fechamento, users.sst); }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const f = process.env.DB_PATH || path.join(root, 'data', 'operar-alerta.db');
  if (process.argv.includes('--reset')) for (const s of ['', '-wal', '-shm']) fs.rmSync(f + s, { force: true });
  openDb(f);
  if (get('SELECT id FROM users LIMIT 1')) { console.log('O banco já possui dados. Use "npm run seed" (que reinicia o banco) para recriar.'); process.exit(0); }
  seedBase(); if (process.env.SEED_DEMO !== 'false') seedDemo();
  console.log('Banco criado em', f);
}
