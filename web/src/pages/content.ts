export type Sec = { h: string; p?: string[]; list?: string[]; callout?: string; info?: string };
export type Info = { titulo: string; lead: string; secoes: Sec[] };
export const INFO: Record<string, Info> = {
  projeto: {
    titulo: 'O que é o OPERAR ALERTA',
    lead: 'Uma plataforma que transforma informações sobre as condições de trabalho em indicadores coletivos para apoiar a prevenção de riscos psicossociais na construção civil.',
    secoes: [
      { h: 'Da percepção do trabalhador à prevenção no canteiro', p: ['O OPERAR ALERTA conecta a percepção dos trabalhadores, a identificação de fatores psicossociais, a análise das condições de trabalho e a atuação de SST, SESMT e CIPA, gerando medidas preventivas acompanhadas por indicadores.', 'O trabalhador registra, em poucos segundos, como foi o seu dia e o que mais o afetou. A equipe de SST enxerga apenas o conjunto: indicadores por obra, fase, frente e equipe, sempre anonimizados.'] },
      { h: 'Identificar. Prevenir. Acompanhar. Agir.', list: ['Identificar: check-in rápido e confirmação de contexto no início do dia.', 'Prevenir: conteúdos breves, pílulas de bem-estar e roteiros de DDS.', 'Acompanhar: Mapa Psicossocial, dashboard e Diário Psicossocial da Obra.', 'Agir: Matriz de Riscos, Plano de Ação e reavaliação da eficácia.'] },
      { h: 'O que o OPERAR ALERTA não faz', list: ['Não diagnostica transtornos mentais nem avalia a saúde de nenhum trabalhador.', 'Não determina aptidão ou inaptidão para o trabalho.', 'Não expõe respostas individuais: os indicadores são coletivos e só aparecem acima de um número mínimo de respondentes.', 'Não deve ser usado para punição, seleção ou exclusão de trabalhadores.'], callout: 'A avaliação técnica continua sendo responsabilidade do profissional de SST. A plataforma organiza informações e acompanha medidas; não substitui o julgamento técnico.' },
    ],
  },
  'como-funciona': {
    titulo: 'Como funciona',
    lead: 'Um ciclo contínuo: identificar → analisar → intervir → acompanhar → reavaliar.',
    secoes: [
      { h: '1. Identificar', p: ['No início do dia, o trabalhador confirma o contexto (obra, fase, frente e equipe) e responde ao check-in: verde, amarelo ou vermelho, com até três fatores que afetaram o dia.'] },
      { h: '2. Analisar', p: ['Os registros viram indicadores coletivos no Mapa Psicossocial e no dashboard. O profissional de SST usa a Matriz de Riscos para avaliar probabilidade e gravidade e registrar evidências.'] },
      { h: '3. Intervir', p: ['O Plano de Ação registra a medida preventiva, o responsável, o prazo, o indicador de eficácia e a forma de verificação, em três níveis: organização do trabalho; informação e condições do canteiro; suporte e liderança.'] },
      { h: '4. Acompanhar', p: ['O Diário Psicossocial da Obra reúne, semana a semana, acontecimentos coletivos e ações realizadas. O painel do gestor mostra pendências, tendências e evolução das medidas.'] },
      { h: '5. Reavaliar', p: ['Depois da intervenção, compara-se a frequência do fator antes e depois. Se a medida não funcionou, o ciclo recomeça com uma nova ação. Esse comparativo apoia a decisão, mas não prova causa e efeito isoladamente.'] },
    ],
  },
  'riscos-psicossociais': {
    titulo: 'Riscos psicossociais no trabalho',
    lead: 'Fatores ligados à organização, às condições e às relações de trabalho que podem afetar a saúde, a segurança e o desempenho.',
    secoes: [
      { h: 'Exemplos para observação no canteiro', list: ['Pressão excessiva por metas e prazos.', 'Jornadas e ritmos que favorecem a fadiga e a falta de pausas.', 'Falta de clareza sobre tarefas e falhas de comunicação.', 'Retrabalho e mudanças frequentes de atividade.', 'Conflitos entre equipes, assédio e falta de apoio da liderança.', 'Isolamento em obras distantes e alojamentos.'] },
      { h: 'A origem está na organização do trabalho', p: ['A cartilha técnica que fundamenta o projeto parte de um princípio: a fonte do risco está na organização do trabalho, não em um suposto ponto fraco de quem trabalha. Por isso as medidas de maior prioridade atuam no planejamento, no ritmo, na informação e na liderança.'] },
      { h: 'Sinais indicam onde investigar', p: ['Um sinal observável (por exemplo, aumento de retrabalho) indica onde investigar, mas não prova a causa. A plataforma separa percepção coletiva, análise técnica e ação.'] },
    ],
  },
  'nr-1': {
    titulo: 'NR-1 e os riscos psicossociais',
    lead: 'A NR-1 estabelece o gerenciamento de riscos ocupacionais (GRO) e, em sua redação atualizada, inclui os fatores de risco psicossocial relacionados ao trabalho.',
    secoes: [
      { h: 'O que a cartilha registra', p: ['Segundo a Cartilha Técnica OPERAR ALERTA (v3), a atualização do capítulo 1.5 da NR-1 foi publicada pela Portaria MTE nº 1.419/2024, com vigência iniciada em 26 de maio de 2026 após prorrogação pela Portaria MTE nº 765/2025.', 'O gerenciamento dos fatores psicossociais segue as mesmas etapas dos demais riscos: identificar, avaliar, classificar e prevenir, com abordagem multidisciplinar, observação das condições de trabalho e consideração da percepção dos trabalhadores.'], callout: 'Conteúdo educativo. Para fins legais, consulte sempre o texto oficial vigente das normas.' },
      { h: 'Como o OPERAR ALERTA se conecta', list: ['Check-in e Mapa Psicossocial: consulta à percepção dos trabalhadores.', 'Matriz de Riscos: avaliação e classificação feitas por profissional responsável.', 'Plano de Ação: medidas, responsáveis, prazos e verificação de eficácia.'] },
    ],
  },
  'gro-pgr': {
    titulo: 'GRO e PGR',
    lead: 'O GRO é a estrutura contínua de gerenciamento de riscos; o PGR é o programa que a materializa em documentos e ações.',
    secoes: [
      { h: 'Como se organizam', p: ['O PGR inclui, no mínimo, o Inventário de Riscos Ocupacionais e o Plano de Ação. Os fatores psicossociais entram nesse inventário como qualquer outro perigo: são identificados, avaliados, classificados e controlados.'] },
      { h: 'O papel da plataforma', list: ['A Matriz de Riscos apoia a avaliação técnica (probabilidade × gravidade).', 'O Plano de Ação registra medidas, prazos e indicadores de eficácia.', 'O Diário Psicossocial documenta o acompanhamento.', 'Os relatórios em PDF e CSV ajudam a compor a evidência de gestão.'], callout: 'A plataforma apoia o processo; a elaboração e a responsabilidade técnica do PGR permanecem com os profissionais habilitados.' },
    ],
  },
  'saude-e-seguranca': {
    titulo: 'Saúde e segurança no trabalho',
    lead: 'Segurança não se faz apenas com EPIs: também depende de condições de trabalho que preservem a atenção e o bem-estar.',
    secoes: [
      { h: 'Prevenção antecipatória', p: ['Pressão por produtividade → redução de pausas → fadiga → queda de atenção → erro ou quase-acidente → acidente ou afastamento. Quanto mais cedo a intervenção, mais eficaz. Não se pretende prever quem vai adoecer, mas identificar e corrigir condições coletivas.'] },
      { h: 'Quem atua', list: ['Trabalhadores: registram a percepção do dia e participam do DDS.', 'Técnico de Segurança e SST/SESMT: analisam, avaliam riscos e conduzem ações.', 'CIPA: leva a escuta dos trabalhadores à gestão e acompanha indicadores.', 'Gestão: decide e viabiliza medidas na organização do trabalho.'] },
    ],
  },
  'mapa-psicossocial': {
    titulo: 'Mapa Psicossocial do Canteiro',
    lead: 'OBRA → FASE → FRENTE → EQUIPE → INDICADORES: onde estão os fatores que mais afetam o dia de trabalho.',
    secoes: [
      { h: 'Exemplo ilustrativo (dados demonstrativos)', p: ['Obra demonstrativa "Residencial Boa Vista". Os fatores abaixo são ilustrativos e não representam uma obra real.'], list: ['Fundação: ritmo intenso e fadiga.', 'Estrutura: pressão por prazo e sobrecarga.', 'Alvenaria: falhas de comunicação.', 'Instalações: conflitos entre equipes.', 'Acabamento: retrabalho e sobrecarga.'] },
      { h: 'O que o mapa permite', list: ['Selecionar a obra e visualizar as fases.', 'Descer até frente e equipe e consultar indicadores.', 'Comparar períodos e acompanhar a evolução.', 'Relacionar indicadores a ações preventivas e à matriz de riscos.'], callout: 'Anonimização: indicadores só são exibidos quando há um número mínimo de respondentes no grupo. Nenhuma resposta individual é exibida.' },
    ],
  },
  privacidade: {
    titulo: 'Política de privacidade',
    lead: 'Como o OPERAR ALERTA trata as informações registradas por trabalhadores e profissionais.',
    secoes: [
      { h: 'Dados tratados', list: ['Cadastro: nome, e-mail, função e vínculo com obra e equipe, definidos pelo administrador.', 'Check-in: data, classificação (verde, amarelo ou vermelho), fatores selecionados e observação opcional.', 'Registros de uso: auditoria de ações administrativas (sem o conteúdo das respostas).'] },
      { h: 'Quem vê o quê', list: ['O histórico individual de check-ins é visível somente ao próprio trabalhador. Observações livres nunca são exibidas à gestão.', 'SST, CIPA e gestores veem apenas indicadores coletivos, agregados por obra, fase, frente e equipe.', 'Grupos com menos respondentes que o mínimo configurado (padrão: 5) têm os indicadores ocultados para evitar identificação.'] },
      { h: 'Finalidade e limites', p: ['Os dados servem exclusivamente à prevenção: identificar condições de trabalho que merecem atenção e acompanhar medidas. Não podem ser usados para punição, diagnóstico, seleção ou exclusão de trabalhadores, nem para determinar aptidão profissional.'], callout: 'Este texto é uma política-base para o projeto acadêmico/demonstrativo. Uma implantação real deve ser revisada pelo encarregado de dados e pelo jurídico da empresa, conforme a LGPD.' },
      { h: 'Segurança', list: ['Senhas armazenadas com hash (scrypt).', 'Sessão em cookie HttpOnly, validade de 8 horas.', 'Controle de acesso por perfil e por obra em todas as rotas.', 'Limite de tentativas de login e validação de todos os formulários.'] },
    ],
  },
};
export const QUICK_TIPS = [
  { t: 'Pausas contam como segurança', d: 'Pausas curtas ao longo do dia ajudam a manter a atenção, principalmente antes de tarefas críticas como trabalho em altura e operação de máquinas.' },
  { t: 'Hidratação e alimentação', d: 'Beba água ao longo do turno, mesmo sem sede. Cansaço e calor reduzem a atenção e o tempo de reação.' },
  { t: 'Dúvida não é fraqueza', d: 'Perguntar antes de executar evita erro e retrabalho. Confirme a tarefa com o responsável quando a instrução não estiver clara.' },
  { t: 'Comunique mudanças', d: 'Mudou a atividade, faltou material ou a equipe está reduzida? Avise o encarregado ou o técnico de segurança. Isso faz parte da prevenção.' },
  { t: 'Respeito entre colegas', d: 'Gritos, humilhação e piadas ofensivas não fazem parte do trabalho. Use o canal definido pela empresa para relatar situações de desrespeito.' },
  { t: 'Descanso importa', d: 'Dormir mal por vários dias reduz a atenção. Se o cansaço estiver afetando o seu trabalho, converse com o responsável pela sua equipe.' },
];
export const PILULAS = [
  { min: 1, titulo: 'Respiração rápida', desc: 'Para recuperar o foco entre uma tarefa e outra.', passos: ['Sente-se ou apoie-se com os pés firmes no chão.', 'Inspire pelo nariz contando 4.', 'Segure o ar contando 2.', 'Solte pela boca devagar contando 6. Repita no ritmo do círculo.'] },
  { min: 2, titulo: 'Descompressão', desc: 'Para soltar a tensão do ombro e do pescoço.', passos: ['Gire os ombros para trás 5 vezes.', 'Incline a cabeça para um lado e para o outro, sem forçar.', 'Abra e feche as mãos 10 vezes.', 'Respire fundo 3 vezes, soltando o ar devagar.'] },
  { min: 3, titulo: 'Redução de tensão', desc: 'Para o fim de uma tarefa pesada ou depois de um dia corrido.', passos: ['Alongue braços e costas com calma.', 'Beba água.', 'Observe cinco coisas ao redor e três sons que você ouve.', 'Respire pelo ritmo do círculo por 1 minuto.'] },
  { min: 5, titulo: 'Relaxamento guiado', desc: 'Para quando o dia está muito pesado (faça em local seguro).', passos: ['Encontre um lugar seguro e sentado.', 'Relaxe a testa, a mandíbula e os ombros.', 'Percorra o corpo dos pés à cabeça soltando a tensão.', 'Respire devagar. Ao terminar, avise o responsável se precisar de ajuda.'] },
];
