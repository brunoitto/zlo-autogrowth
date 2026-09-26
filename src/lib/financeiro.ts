/** Tipos e regras do financeiro que servem ao servidor e à tela. */

export const CATEGORIAS = {
  entrada: { mensalidade: 'Mensalidade', implementacao: 'Implementação', servico: 'Serviço avulso', outra_entrada: 'Outra entrada' },
  saida: { ferramentas: 'Ferramentas e sistemas', equipe: 'Equipe', impostos: 'Impostos', marketing: 'Marketing', outra_saida: 'Outra saída' },
} as const;

export type Natureza = keyof typeof CATEGORIAS;
export const ehNatureza = (v: unknown): v is Natureza => v === 'entrada' || v === 'saida';
export const ehCategoria = (natureza: Natureza, v: unknown) => typeof v === 'string' && v in CATEGORIAS[natureza];
export const rotuloCategoria = (natureza: Natureza, categoria: string) => (CATEGORIAS[natureza] as Record<string, string>)[categoria] ?? categoria;

export type Lancamento = {
  id: string; natureza: Natureza; categoria: string; loja_id: string | null; loja_nome: string; cliente: string;
  descricao: string; valor: number; vencimento: string; pago_em: string | null; serie_id: string | null; autor: string; criado_em: string;
};

export type LancamentoForm = {
  natureza: Natureza; categoria: string; loja_id: string; cliente: string; descricao: string;
  valor: string; vencimento: string; pago: boolean; pago_em: string; meses: string;
};

/** Mês no formato AAAA-MM, pela data de São Paulo. */
export const mesAtual = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7);
export const paraMes = (v: unknown) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : mesAtual();

export function limitesDoMes(mes: string) {
  const [ano, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  return { de: `${mes}-01`, ate: `${mes}-${String(ultimo).padStart(2, '0')}` };
}

export function somarMes(mes: string, n: number) {
  const [ano, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(ano, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const nomeDoMes = (mes: string) => {
  const t = new Date(`${mes}-15T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export const reaisCentavos = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
