export const qualificationQuestions = {
  role: { label: 'Qual é o seu papel na loja?', options: ['Proprietário(a) ou sócio(a)', 'Gerente ou diretor(a)', 'Responsável pelo marketing', 'Vendedor(a)', 'Estou abrindo uma loja'] },
  overTen: { label: 'Sua loja tem mais de 10 carros no estoque?', options: ['Sim, mais de 10 carros', 'Não, até 10 carros'] },
  sales: { label: 'Quantos veículos sua loja vende por mês?', options: ['Ainda não comecei a vender', '1 a 5 veículos', '6 a 10 veículos', '11 a 20 veículos', '21 a 40 veículos', 'Mais de 40 veículos'] },
  challenge: { label: 'Qual é o principal desafio hoje?', options: ['Gerar mais oportunidades qualificadas', 'Responder os leads com rapidez', 'Organizar o comercial e o follow-up', 'Vender veículos parados no estoque', 'Entender quais anúncios geram vendas'] },
  timing: { label: 'Quando pretende melhorar essa operação?', options: ['O quanto antes', 'Nos próximos 30 dias', 'Em até 3 meses', 'Estou pesquisando possibilidades'] },
} as const;
export type QualificationKey = keyof typeof qualificationQuestions;
export type Qualification = Record<QualificationKey, string>;
