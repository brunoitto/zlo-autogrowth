/** Pré-lista de modelos da OpenAI para o cadastro em /admin/modelos. Preços em
 * US$ por milhão de tokens, conferidos em developers.openai.com/api/docs/pricing
 * em 25/09/2026 — confira de novo antes de cadastrar. O ID fica no formato
 * `fabricante/modelo` (o mesmo gravado em modelos_ia). */
export const catalogoModelos = [
  { id: 'openai/gpt-5.4-mini', nome: 'GPT-5.4 mini', entrada: 0.75, saida: 4.5 },
  { id: 'openai/gpt-5.4-nano', nome: 'GPT-5.4 nano', entrada: 0.2, saida: 1.25 },
  { id: 'openai/gpt-5.4', nome: 'GPT-5.4', entrada: 2.5, saida: 15 },
  { id: 'openai/gpt-5-mini', nome: 'GPT-5 mini', entrada: 0.25, saida: 2 },
  { id: 'openai/gpt-5-nano', nome: 'GPT-5 nano', entrada: 0.05, saida: 0.4 },
  { id: 'openai/gpt-4.1-mini', nome: 'GPT-4.1 mini', entrada: 0.4, saida: 1.6 },
  { id: 'openai/gpt-4o-mini', nome: 'GPT-4o mini', entrada: 0.15, saida: 0.6 },
];

export const MODELO_PADRAO = 'openai/gpt-5.4-mini';

/** A API da OpenAI quer o nome sem o prefixo do fabricante: `gpt-5.4-mini`. */
export const idNaOpenAI = (id: string) => id.replace(/^openai\//, '');

/** A família GPT-5 recusa `temperature` fora do padrão; só os modelos
 * anteriores recebem o parâmetro. */
export const aceitaTemperatura = (id: string) => !idNaOpenAI(id).startsWith('gpt-5');
