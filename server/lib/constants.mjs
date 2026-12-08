export const ROLES = {
  trabalhador: 'Trabalhador',
  tecnico: 'Técnico de Segurança',
  sst: 'SST/SESMT',
  cipa: 'CIPA',
  gestor: 'Gestor',
  admin: 'Administrador',
};
export const STAFF = ['tecnico', 'sst', 'cipa', 'gestor', 'admin'];

// Permissões por perfil (única fonte da verdade; o cliente recebe a lista em /api/me)
export const CAPS = {
  'analytics.view': STAFF,
  'manager.view': ['gestor', 'sst', 'admin'],
  'registry.view': STAFF,
  'registry.edit': ['admin', 'sst'],
  'risks.view': STAFF,
  'risks.edit': ['tecnico', 'sst', 'admin'],
  'actions.view': STAFF,
  'actions.edit': ['tecnico', 'sst', 'gestor', 'admin'],
  'actions.delete': ['sst', 'admin'],
  'diary.view': STAFF,
  'diary.edit': ['tecnico', 'sst', 'cipa', 'admin'],
  'dds.edit': ['tecnico', 'sst', 'cipa', 'gestor', 'admin'],
  'library.edit': ['admin', 'sst'],
  'reports.view': STAFF,
  'users.manage': ['admin'],
  'settings.edit': ['admin'],
  'worker.area': ['trabalhador'],
};
export const capsFor = (role) => Object.keys(CAPS).filter((c) => CAPS[c].includes(role));

export const NIVEIS_CHECKIN = ['verde', 'amarelo', 'vermelho'];
export const FATORES = [
  'Ritmo intenso', 'Pressão por prazos', 'Sobrecarga', 'Fadiga', 'Falta de pausas',
  'Falhas de comunicação', 'Conflitos', 'Retrabalho', 'Falta de materiais',
  'Mudanças nas atividades', 'Falta de apoio', 'Outros',
];
export const MOTIVOS_DESLOCAMENTO = [
  'Fui deslocado temporariamente', 'Estou apoiando outra equipe',
  'Houve mudança de atividade', 'Outro',
];
export const STATUS_ACAO = ['pendente', 'em_andamento', 'concluida', 'em_reavaliacao'];
export const STATUS_RISCO = ['aberto', 'em_avaliacao', 'medida_definida', 'monitorando', 'encerrado'];
export const TEMAS_DDS = [
  'Estresse', 'Fadiga', 'Sono', 'Comunicação', 'Assédio', 'Conflitos',
  'Pressão por produtividade', 'Saúde mental', 'Trabalho em equipe', 'Organização do trabalho',
];
export const CATEGORIAS_BIBLIOTECA = [
  'NR-1', 'GRO/PGR', 'Riscos psicossociais', 'Saúde mental', 'Construção civil',
  'SST', 'CIPA', 'SESMT', 'DDS', 'Materiais educativos',
];
export const NIVEIS_CONTROLE = {
  1: 'Organização do trabalho',
  2: 'Informação e condições do canteiro',
  3: 'Suporte e liderança',
};

export function nivelRisco(p, g) {
  const s = p * g;
  if (s >= 20) return { pontuacao: s, nivel: 'Crítico' };
  if (s >= 10) return { pontuacao: s, nivel: 'Alto' };
  if (s >= 5) return { pontuacao: s, nivel: 'Moderado' };
  return { pontuacao: s, nivel: 'Baixo' };
}
