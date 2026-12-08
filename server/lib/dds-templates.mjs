// Roteiros-base de DDS (5 a 10 minutos) alinhados à cartilha: tema, perigo, fator psicossocial, pergunta à equipe, medida preventiva e canal.
export const DDS_BASE = {
  'Estresse': {
    objetivo: 'Reconhecer como a pressão do dia a dia no canteiro pode afetar a atenção e combinar formas de aliviá-la dentro da própria organização do trabalho.',
    mensagem: 'Sentir tensão em uma obra é comum, e a causa costuma estar no ritmo, nos prazos e na comunicação, não em fraqueza de quem trabalha. Quando a tensão aparece, falar cedo ajuda a equipe a ajustar a tarefa antes que ocorra um erro.',
    pergunta: 'O que pode dificultar este trabalho hoje e aumentar a pressão sobre a equipe?',
    orientacao: 'Faça pausas curtas, respire fundo por um minuto antes de tarefas críticas e comunique ao responsável qualquer ajuste necessário na tarefa ou no ritmo.',
    fechamento: 'Quem precisar ajustar o ritmo ou conversar sobre o dia pode procurar o encarregado, o técnico de segurança ou o canal de apoio. Comunicar uma dificuldade faz parte da segurança.',
  },
  'Fadiga': {
    objetivo: 'Mostrar a relação entre cansaço, queda de atenção e risco de erro, e reforçar a importância das pausas e do descanso.',
    mensagem: 'O cansaço reduz a atenção e a capacidade de reação. Em atividades como trabalho em altura, operação de máquinas e movimentação de cargas, um pequeno descuido pode ter consequências graves.',
    pergunta: 'Em quais atividades ou horários a equipe percebe mais cansaço e o que poderia ser ajustado?',
    orientacao: 'Respeite as pausas programadas, hidrate-se, revezar tarefas pesadas ou repetitivas e avise o responsável antes de iniciar uma atividade de risco se estiver exausto(a).',
    fechamento: 'Pausa planejada é medida de prevenção. Se as pausas estiverem sendo suprimidas, a equipe deve comunicar para que o planejamento seja revisto.',
  },
  'Sono': {
    objetivo: 'Reforçar que o sono adequado é parte da prevenção de acidentes e discutir condições que atrapalham o descanso, como alojamento e jornada.',
    mensagem: 'Dormir mal por vários dias diminui a atenção, aumenta a irritabilidade e piora o tempo de reação. O descanso depende também de jornada, deslocamento e condições do alojamento.',
    pergunta: 'O que atrapalha o descanso da equipe (jornada, deslocamento, alojamento) e o que poderia melhorar?',
    orientacao: 'Procure manter horários regulares, reduzir telas antes de dormir, evitar excesso de cafeína no fim do dia e comunicar condições do alojamento que prejudicam o descanso.',
    fechamento: 'Se o cansaço estiver afetando o trabalho, converse com o responsável. Ajustes de tarefa e de jornada podem ser avaliados pela gestão da obra.',
  },
  'Comunicação': {
    objetivo: 'Identificar falhas de comunicação entre equipes e frentes que geram retrabalho, improviso e risco.',
    mensagem: 'Ordens conflitantes, informações que não chegam e mudanças sem aviso produzem retrabalho e improviso. Uma comunicação clara é uma barreira de segurança.',
    pergunta: 'Que informação faltou ou chegou tarde nesta semana e atrapalhou o trabalho?',
    orientacao: 'Confirme a tarefa antes de executar, repita a instrução em caso de dúvida, pergunte a quem decide e registre mudanças relevantes para toda a equipe.',
    fechamento: 'Dúvida não é falta de comprometimento. Perguntar antes evita erro. Dificuldades de comunicação entre equipes devem ser levadas ao encarregado ou ao técnico de segurança.',
  },
  'Assédio': {
    objetivo: 'Reforçar o respeito no ambiente de trabalho e informar como acolher e encaminhar situações de assédio moral ou sexual.',
    mensagem: 'Gritos, humilhação, ameaças e piadas ofensivas não são parte do trabalho e comprometem a segurança, pois fazem as pessoas esconderem erros e deixarem de relatar riscos. Todos têm direito a um ambiente respeitoso.',
    pergunta: 'Como podemos manter o respeito na equipe, mesmo sob pressão de prazo?',
    orientacao: 'Trate colegas com respeito, não reproduza comportamentos ofensivos e use os canais definidos pela empresa para relatar situações de assédio, sem expor ninguém em público.',
    fechamento: 'Quem presenciar ou sofrer situação de desrespeito pode procurar o canal de apoio definido pela empresa. Os relatos devem ser tratados com sigilo e sem retaliação.',
  },
  'Conflitos': {
    objetivo: 'Reconhecer conflitos recorrentes como sinal de problema de organização e combinar formas respeitosas de resolvê-los.',
    mensagem: 'Conflitos frequentes entre equipes costumam indicar sobreposição de tarefas, ordens contraditórias ou pressão por prazo. Resolver a origem é mais eficaz do que culpar pessoas.',
    pergunta: 'Que situação de trabalho tem gerado discussões e o que poderia ser combinado para evitá-la?',
    orientacao: 'Converse com calma, foque na tarefa e não na pessoa, e leve impasses que se repetem ao encarregado ou ao técnico de segurança para ajuste do planejamento.',
    fechamento: 'Conflito recorrente é informação para a gestão. Registrar e comunicar permite corrigir a causa.',
  },
  'Pressão por produtividade': {
    objetivo: 'Discutir como metas e prazos podem reduzir pausas e aumentar o risco, e quando comunicar.',
    mensagem: 'Metas apertadas, atrasos e pagamento por produção podem levar a encurtar intervalos e a atalhos. Quando a meta é incompatível com a segurança, o ajuste cabe ao planejamento, não ao trabalhador.',
    pergunta: 'Se a equipe estiver atrasada e pedirem para reduzir o intervalo, qual seria a atitude preventiva?',
    orientacao: 'Não aceite automaticamente a redução de pausas. Avalie a condição de trabalho, comunique a situação e peça revisão do planejamento antes de acelerar o ritmo.',
    fechamento: 'Segurança e prazo se planejam juntos. A situação deve ser comunicada ao encarregado, ao técnico de segurança ou ao canal definido pela empresa.',
  },
  'Saúde mental': {
    objetivo: 'Tratar a saúde mental como parte da prevenção, com linguagem respeitosa e sem rotular pessoas.',
    mensagem: 'Cuidar da saúde mental também é prevenir acidentes. As condições de trabalho, como ritmo, jornada, relações e apoio, influenciam o bem-estar. Pedir ajuda é atitude responsável.',
    pergunta: 'O que a obra poderia fazer para a equipe se sentir mais apoiada no dia a dia?',
    orientacao: 'Converse com alguém de confiança, use as pausas, procure o canal de apoio da empresa e, se necessário, busque atendimento em serviço de saúde. Ninguém aqui será avaliado ou rotulado por falar sobre isso.',
    fechamento: 'Esta conversa não é avaliação de saúde de ninguém. Se precisar de apoio, o canal definido pela empresa e o responsável pela sua equipe estão à disposição.',
  },
  'Trabalho em equipe': {
    objetivo: 'Fortalecer a cooperação e o apoio entre colegas como fatores de proteção no canteiro.',
    mensagem: 'Equipes que se apoiam percebem riscos mais cedo, dividem melhor as tarefas e se comunicam melhor. O apoio entre colegas e da liderança protege contra a sobrecarga.',
    pergunta: 'Em que momento do dia a ajuda de um colega faz mais diferença na nossa equipe?',
    orientacao: 'Combine a divisão das tarefas antes de começar, avise quando precisar de apoio, acolha quem chegou há pouco tempo e compartilhe informações importantes.',
    fechamento: 'Cuidar do colega é cuidar da segurança de todos. Sugestões para melhorar a organização da equipe podem ser levadas ao encarregado.',
  },
  'Organização do trabalho': {
    objetivo: 'Mostrar que ritmo, sequência de tarefas, equipe e recursos são fatores de segurança e que a escuta de quem executa melhora o planejamento.',
    mensagem: 'Falta de material, mudanças de última hora, equipe reduzida e tarefas mal sequenciadas geram pressa, retrabalho e risco. Quem executa conhece onde o planejamento pode melhorar.',
    pergunta: 'Que mudança no planejamento ou na organização da frente tornaria o trabalho mais seguro e menos cansativo?',
    orientacao: 'Informe faltas de material, conflitos de agenda entre equipes e mudanças de atividade ao responsável; registre sugestões para a reunião de planejamento.',
    fechamento: 'As sugestões da equipe serão levadas ao planejamento e a devolutiva será dada no próximo DDS.',
  },
};
export function gerarDds(tema, dado) {
  const b = DDS_BASE[tema]; if (!b) return null;
  const out = { tema, titulo: `DDS — ${tema}`, ...b };
  if (dado) out.mensagem += ` Dado coletivo da obra (anonimizado): ${dado}`;
  return out;
}
