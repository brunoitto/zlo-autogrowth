/** Estrutura da base de conhecimento da loja e perguntas da entrevista de
 * onboarding. Compartilhado entre servidor e navegador: aqui só há textos
 * fixos, nada de dado da loja. */

export type Nivel = 'basico' | 'profundo' | 'interno';
export type Origem = 'modelo' | 'ia' | 'admin' | 'lojista';
export type ArquivoConhecimento = { id: string; caminho: string; conteudo: string; nivel: Nivel; origem: Origem; atualizado_em: string };
export type StatusEntrevista = 'pendente' | 'enviada' | 'gerada';
export type Turno = { autor: 'ia' | 'loja'; texto: string };
export type Entrevista = { respostas: Record<string, string>; conversa: Turno[]; status: StatusEntrevista; enviada_em: string | null; gerada_em: string | null };

export const niveis: Record<Nivel, { rotulo: string; descricao: string }> = {
  basico: { rotulo: 'Básico', descricao: 'A loja lê e edita.' },
  profundo: { rotulo: 'Profundo', descricao: 'A loja só lê; a equipe ZLO edita.' },
  interno: { rotulo: 'Interno ZLO', descricao: 'Só a equipe ZLO vê. Não chega à loja nem à Assistente.' },
};

export const ehNivel = (v: unknown): v is Nivel => v === 'basico' || v === 'profundo' || v === 'interno';

export const pastas: { id: string; nome: string; descricao: string }[] = [
  { id: '00_memory', nome: 'Memória', descricao: 'Resumo vivo da loja, decisões e aprendizados. A Assistente lê sempre.' },
  { id: '01_contexto', nome: 'Contexto', descricao: 'Quem é a loja: dados, equipe, história e público.' },
  { id: '02_estrategia', nome: 'Estratégia', descricao: 'Posicionamento, metas, concorrência e plano de ação.' },
  { id: '03_ads', nome: 'Anúncios', descricao: 'Tráfego pago: contas, verba, públicos e histórico de campanhas.' },
  { id: '04_site', nome: 'Site', descricao: 'Briefing e informações do site, quando houver.' },
  { id: '05_contratos', nome: 'Contratos', descricao: 'Contrato com a ZLO: escopo, valores e vigência.' },
  { id: '06_reuniao', nome: 'Reuniões', descricao: 'Atas de reunião, uma por arquivo.' },
  { id: '07_relatorios', nome: 'Relatórios', descricao: 'Relatórios de resultado por período.' },
  { id: '08_entregas', nome: 'Entregas', descricao: 'O que a ZLO entregou e quando.' },
  { id: '09_assets', nome: 'Assets', descricao: 'Logo, fotos, cores e links dos arquivos da marca.' },
  { id: '10_comercial', nome: 'Comercial', descricao: 'Pagamento, financiamento, troca, garantia e negociação.' },
  { id: '11_atendimento', nome: 'Atendimento', descricao: 'Tom de voz, perguntas frequentes e regras de atendimento.' },
  { id: '12_conteudo', nome: 'Conteúdo', descricao: 'Linha editorial e ideias para as redes sociais.' },
];

export const pastaDe = (caminho: string) => caminho.slice(0, caminho.lastIndexOf('/'));
export const nomeDe = (caminho: string) => caminho.slice(caminho.lastIndexOf('/') + 1);
export const caminhoValido = (caminho: string) => /^([a-z0-9_-]+\/)+[a-z0-9_-]+\.md$/.test(caminho) && caminho.length <= 200;

type Modelo = { caminho: string; nivel: Nivel; conteudo: string };

const md = (titulo: string, secoes: string[]) => `# ${titulo}\n\n${secoes.map(s => `## ${s}\n\n—`).join('\n\n')}\n`;

/** Esqueleto criado para toda loja. A IA preenche estes arquivos a partir da
 * entrevista; o admin cria outros (atas, relatórios) à mão. */
export const modelos: Modelo[] = [
  { caminho: '00_memory/resumo.md', nivel: 'profundo', conteudo: md('Resumo da loja', ['Em uma frase', 'O que mais importa hoje', 'Pontos de atenção']) },
  { caminho: '00_memory/decisoes.md', nivel: 'profundo', conteudo: '# Decisões\n\nRegistre aqui decisões tomadas com a loja, com data.\n\n- AAAA-MM-DD — decisão\n' },
  { caminho: '00_memory/aprendizados.md', nivel: 'profundo', conteudo: '# Aprendizados\n\nO que funcionou, o que não funcionou e preferências da loja descobertas no dia a dia.\n\n—\n' },

  { caminho: '01_contexto/empresa.md', nivel: 'basico', conteudo: md('Dados da loja', ['Nome e razão social', 'Endereço', 'Telefones e WhatsApp', 'Site e redes sociais', 'Horário de funcionamento']) },
  { caminho: '01_contexto/equipe.md', nivel: 'basico', conteudo: md('Equipe', ['Pessoas e funções', 'Quem decide o quê']) },
  { caminho: '01_contexto/historia.md', nivel: 'profundo', conteudo: md('História e diferenciais', ['Como a loja começou', 'Diferenciais', 'Valores']) },
  { caminho: '01_contexto/publico.md', nivel: 'profundo', conteudo: md('Público e mercado', ['Cliente ideal', 'Veículos que a loja trabalha', 'Região atendida']) },

  { caminho: '02_estrategia/posicionamento.md', nivel: 'profundo', conteudo: md('Posicionamento', ['Como a loja quer ser vista', 'Mensagem principal', 'Concorrentes e como se diferenciar']) },
  { caminho: '02_estrategia/metas.md', nivel: 'profundo', conteudo: md('Metas', ['Situação atual', 'Metas de vendas', 'Foco do momento']) },
  { caminho: '02_estrategia/plano_de_acao.md', nivel: 'profundo', conteudo: md('Plano de ação', ['Próximos 30 dias', 'Próximos 90 dias']) },

  { caminho: '03_ads/visao_geral.md', nivel: 'profundo', conteudo: md('Anúncios', ['Onde a loja anuncia', 'Verba mensal', 'Objetivos', 'O que já funcionou']) },
  { caminho: '03_ads/historico_campanhas.md', nivel: 'profundo', conteudo: '# Histórico de campanhas\n\n| Período | Campanha | Verba | Resultado |\n|---|---|---|---|\n' },

  { caminho: '04_site/briefing.md', nivel: 'profundo', conteudo: md('Site', ['Endereço atual', 'Objetivo do site', 'Páginas e conteúdo', 'Referências']) },

  { caminho: '05_contratos/contrato_zlo.md', nivel: 'profundo', conteudo: md('Contrato com a ZLO', ['Serviços contratados', 'Valores', 'Vigência', 'Observações']) },

  { caminho: '06_reuniao/modelo_de_ata.md', nivel: 'interno', conteudo: '# Reunião AAAA-MM-DD — assunto\n\n## Participantes\n\n—\n\n## Pauta\n\n—\n\n## Decisões\n\n—\n\n## Próximos passos\n\n- [ ] tarefa — responsável — prazo\n' },
  { caminho: '07_relatorios/modelo_de_relatorio.md', nivel: 'interno', conteudo: '# Relatório AAAA-MM\n\n## Resumo\n\n—\n\n## Números\n\n—\n\n## O que funcionou\n\n—\n\n## Próximo mês\n\n—\n' },
  { caminho: '08_entregas/historico.md', nivel: 'profundo', conteudo: '# Entregas da ZLO\n\n| Data | Entrega | Link |\n|---|---|---|\n' },

  { caminho: '09_assets/identidade_visual.md', nivel: 'basico', conteudo: md('Identidade visual', ['Logo (link)', 'Cores', 'Fotos da loja (links)', 'Referências de estilo']) },

  { caminho: '10_comercial/pagamento_e_financiamento.md', nivel: 'profundo', conteudo: md('Pagamento e financiamento', ['Formas de pagamento', 'Financeiras parceiras', 'Entrada mínima e prazos']) },
  { caminho: '10_comercial/troca_e_avaliacao.md', nivel: 'profundo', conteudo: md('Troca e avaliação', ['Aceita troca?', 'Como avalia o usado', 'O que não aceita']) },
  { caminho: '10_comercial/garantia_e_documentacao.md', nivel: 'profundo', conteudo: md('Garantia e documentação', ['Garantia oferecida', 'Documentação e transferência', 'Revisão e laudo']) },
  { caminho: '10_comercial/negociacao.md', nivel: 'profundo', conteudo: md('Negociação', ['Margem de desconto', 'Quem aprova desconto', 'Brindes e condições especiais']) },

  { caminho: '11_atendimento/tom_de_voz.md', nivel: 'profundo', conteudo: md('Tom de voz', ['Como a loja fala', 'Expressões que usa', 'Expressões que evita']) },
  { caminho: '11_atendimento/perguntas_frequentes.md', nivel: 'profundo', conteudo: '# Perguntas frequentes\n\n## Pergunta\n\nResposta.\n' },
  { caminho: '11_atendimento/regras.md', nivel: 'profundo', conteudo: md('Regras de atendimento', ['Nunca dizer ou prometer', 'Quando passar para uma pessoa']) },

  { caminho: '12_conteudo/linha_editorial.md', nivel: 'profundo', conteudo: md('Linha editorial', ['Temas', 'Formatos', 'Frequência', 'Ideias']) },
];

export type Pergunta = { id: string; pergunta: string; dica?: string; curta?: boolean };
export type Etapa = { id: string; titulo: string; descricao: string; perguntas: Pergunta[] };

/** Entrevista de onboarding. Nenhuma pergunta é obrigatória, exceto as de
 * `obrigatorias`: o lojista pode salvar e voltar depois. */
export const etapas: Etapa[] = [
  {
    id: 'loja', titulo: 'Sua loja', descricao: 'Os dados básicos que clientes e equipe precisam saber.',
    perguntas: [
      { id: 'nome_fantasia', pergunta: 'Nome da loja', curta: true },
      { id: 'razao_social', pergunta: 'Razão social e CNPJ', curta: true },
      { id: 'endereco', pergunta: 'Endereço completo', dica: 'Rua, número, bairro, cidade e ponto de referência.' },
      { id: 'telefones', pergunta: 'Telefones e WhatsApp da loja' },
      { id: 'site_redes', pergunta: 'Site e redes sociais', dica: 'Links do site, Instagram, Facebook, TikTok, OLX, Webmotors…' },
      { id: 'horarios', pergunta: 'Horário de funcionamento', dica: 'Dias da semana, sábado, domingo e feriados.' },
    ],
  },
  {
    id: 'historia', titulo: 'História e equipe', descricao: 'Quem está por trás da loja.',
    perguntas: [
      { id: 'historia', pergunta: 'Como a loja começou?', dica: 'Ano de fundação, quem fundou, como chegou até aqui.' },
      { id: 'equipe', pergunta: 'Quem trabalha na loja e o que cada um faz?', dica: 'Nome e função. Ex.: Pedro — vendedor; Juliana — gerente.' },
      { id: 'decisoes', pergunta: 'Quem decide preço, desconto e avaliação de troca?' },
      { id: 'diferenciais', pergunta: 'Por que um cliente deveria comprar com vocês e não no concorrente?' },
    ],
  },
  {
    id: 'mercado', titulo: 'Clientes e mercado', descricao: 'Para quem a loja vende e o que vende.',
    perguntas: [
      { id: 'publico', pergunta: 'Quem é o seu cliente ideal?', dica: 'Idade, perfil, o que procura, como costuma pagar.' },
      { id: 'veiculos', pergunta: 'Que tipo de veículo a loja trabalha?', dica: 'Faixa de preço, marcas, anos, carros, motos, utilitários. Quantos carros em estoque, em média.' },
      { id: 'regiao', pergunta: 'Que cidades e regiões a loja atende?' },
      { id: 'concorrentes', pergunta: 'Quem são os principais concorrentes?' },
    ],
  },
  {
    id: 'comercial', titulo: 'Comercial', descricao: 'Como a loja vende e negocia.',
    perguntas: [
      { id: 'pagamento', pergunta: 'Quais formas de pagamento a loja aceita?' },
      { id: 'financiamento', pergunta: 'Com quais bancos ou financeiras trabalha? Qual a entrada mínima?' },
      { id: 'troca', pergunta: 'Aceita troca? Como avalia o usado?', dica: 'O que aceita e o que não aceita na troca (moto, carro com leilão…).' },
      { id: 'garantia', pergunta: 'Que garantia oferece? Como funciona documentação e transferência?' },
      { id: 'negociacao', pergunta: 'Até quanto de desconto dá para negociar? Oferece algum brinde?' },
    ],
  },
  {
    id: 'atendimento', titulo: 'Atendimento', descricao: 'Como a loja conversa com o cliente.',
    perguntas: [
      { id: 'tom', pergunta: 'Como a loja gosta de falar com o cliente?', dica: 'Formal, descontraído, usa emoji? Alguma expressão típica?' },
      { id: 'faq', pergunta: 'Quais perguntas os clientes mais fazem? E as respostas?' },
      { id: 'nunca', pergunta: 'O que nunca deve ser dito ou prometido?' },
      { id: 'transferir', pergunta: 'Em que situações o cliente deve falar com uma pessoa da loja?' },
    ],
  },
  {
    id: 'metas', titulo: 'Metas e marketing', descricao: 'Onde a loja está e onde quer chegar.',
    perguntas: [
      { id: 'vendas', pergunta: 'Quantos veículos vende por mês hoje? Qual a meta?' },
      { id: 'marketing', pergunta: 'Onde anuncia hoje e quanto investe por mês?', dica: 'Instagram, Meta Ads, Google, OLX, Webmotors, rádio… O que funcionou e o que não funcionou.' },
      { id: 'identidade', pergunta: 'Cores, logo e estilo da marca', dica: 'Cole links do logo e de fotos da loja, se tiver.' },
      { id: 'expectativas', pergunta: 'O que você espera da ZLO nos próximos 3 meses?' },
      { id: 'observacoes', pergunta: 'Mais alguma coisa que devemos saber?' },
    ],
  },
];

export const obrigatorias = ['nome_fantasia', 'telefones', 'horarios'];
export const idsPerguntas = new Set(etapas.flatMap(e => e.perguntas.map(p => p.id)));

export const statusEntrevista: Record<StatusEntrevista, string> = {
  pendente: 'Não enviada',
  enviada: 'Enviada — aguardando a ZLO',
  gerada: 'Base gerada',
};

/** Mantém só respostas de perguntas conhecidas, em texto e com teto. */
export function limparRespostas(entrada: unknown): Record<string, string> {
  const saida: Record<string, string> = {};
  if (!entrada || typeof entrada !== 'object') return saida;
  for (const [id, valor] of Object.entries(entrada)) {
    if (idsPerguntas.has(id) && typeof valor === 'string' && valor.trim()) saida[id] = valor.trim().slice(0, 4000);
  }
  return saida;
}

type LinhaArquivo = { id: string; caminho: string; conteudo: string; nivel: string; origem: string; atualizado_em: string };
type LinhaEntrevista = { respostas: unknown; conversa?: unknown; status: string; enviada_em: string | null; gerada_em: string | null };

/** O check das colunas já restringe os valores; o tipo gerado devolve string. */
export const paraArquivo = (l: LinhaArquivo): ArquivoConhecimento => ({
  id: l.id, caminho: l.caminho, conteudo: l.conteudo, atualizado_em: l.atualizado_em,
  nivel: ehNivel(l.nivel) ? l.nivel : 'profundo',
  origem: (['modelo', 'ia', 'admin', 'lojista'] as const).find(o => o === l.origem) ?? 'admin',
});

export const paraEntrevista = (l: LinhaEntrevista | null): Entrevista => ({
  respostas: limparRespostas(l?.respostas),
  conversa: limparConversa(l?.conversa),
  status: l?.status === 'enviada' || l?.status === 'gerada' ? l.status : 'pendente',
  enviada_em: l?.enviada_em ?? null,
  gerada_em: l?.gerada_em ?? null,
});

export const CONVERSA_MAXIMA = 300;

export function limparConversa(entrada: unknown): Turno[] {
  if (!Array.isArray(entrada)) return [];
  return entrada
    .filter((t): t is Turno => (t?.autor === 'ia' || t?.autor === 'loja') && typeof t?.texto === 'string')
    .map(t => ({ autor: t.autor, texto: t.texto.slice(0, 8000) }))
    .slice(-CONVERSA_MAXIMA);
}
