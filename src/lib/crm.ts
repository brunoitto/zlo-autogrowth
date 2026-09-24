/** Etapas do funil de vendas da ZLO. A ordem é a do kanban; os ids são os
 * aceitos pela coluna `leads.etapa`. */
export const ETAPAS = [
  { id: 'novo', rotulo: 'Novo lead', cor: '#c9c9c9' },
  { id: 'contato', rotulo: 'Contato feito', cor: '#e99051' },
  { id: 'demo_agendada', rotulo: 'Demonstração agendada', cor: '#d3b45e' },
  { id: 'demo_feita', rotulo: 'Demonstração feita', cor: '#7da1dc' },
  { id: 'proposta', rotulo: 'Proposta', cor: '#b88be3' },
  { id: 'ganho', rotulo: 'Fechado (ganho)', cor: '#69b397' },
  { id: 'perdido', rotulo: 'Perdido', cor: '#c77373' },
] as const;

export type Etapa = typeof ETAPAS[number]['id'];
export const ehEtapa = (valor: unknown): valor is Etapa => ETAPAS.some(e => e.id === valor);
export const rotuloEtapa = (id: string) => ETAPAS.find(e => e.id === id)?.rotulo ?? id;

export const FAIXAS_ESTOQUE = ['Até 20 veículos', '21 a 50 veículos', '51 a 100 veículos', 'Mais de 100 veículos'];

export type LeadCrm = {
  id: string; nome: string; empresa: string; email: string; telefone: string; estoque: string;
  etapa: Etapa; vendedor: string; proximo_contato: string | null; valor: number | null; motivo_perda: string;
  origem: 'formulario' | 'manual'; criado_em: string; atualizado_em: string; notas: number;
};

export type NotaCrm = { id: string; tipo: 'nota' | 'etapa'; autor: string; texto: string; criado_em: string };

export type LeadCrmForm = {
  nome: string; empresa: string; email: string; telefone: string; estoque: string; etapa: Etapa;
  vendedor: string; proximo_contato: string; valor: string; motivo_perda: string;
};

/** Data de hoje em São Paulo, no formato da coluna `date` (AAAA-MM-DD). */
export const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

/** Telefones do formulário chegam só com dígitos, sem o 55. */
export function formatarTelefone(digitos: string) {
  const d = digitos.replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digitos;
}

/** Link do WhatsApp: número nacional ganha o código do Brasil. */
export const linkWhatsapp = (digitos: string) => `https://wa.me/${digitos.length <= 11 ? `55${digitos}` : digitos}`;

export const reais = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
