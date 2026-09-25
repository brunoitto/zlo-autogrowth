export const PERIODOS_ADS = { '7': 'Últimos 7 dias', '30': 'Últimos 30 dias', '90': 'Últimos 90 dias', mes: 'Mês atual' } as const;
export type PeriodoAds = keyof typeof PERIODOS_ADS;
export const periodoAds = (valor: unknown): PeriodoAds => typeof valor === 'string' && valor in PERIODOS_ADS ? valor as PeriodoAds : '30';
export type ContaAds = { loja_id: string; conta_id: string; nome: string; moeda: string; fuso: string; meta_mensal: number | null; observacoes: string; sincronizado_em: string | null; dados_desde: string | null; dados_ate: string | null };
export type MetricasAds = { investimento: number; impressoes: number; cliques: number; leads: number; aquisicoes: number; receita: number; conversas: number };
export type CampanhaAds = MetricasAds & { campanha_id: string; nome: string; status: string };
export type DiaAds = MetricasAds & { dia: string };
export type RelatorioAds = { conta: ContaAds | null; campanhas: CampanhaAds[]; diario: DiaAds[] };
export type LinhaAds = MetricasAds & { dia: string; campanha_id: string; nome: string; status: string };
export const metricasVazias = (): MetricasAds => ({ investimento: 0, impressoes: 0, cliques: 0, leads: 0, aquisicoes: 0, receita: 0, conversas: 0 });
export function somarAds(linhas: MetricasAds[]) {
  return linhas.reduce((total, linha) => {
    for (const chave of Object.keys(total) as (keyof MetricasAds)[]) total[chave] += Number(linha[chave]) || 0;
    return total;
  }, metricasVazias());
}
export function indicadoresAds(m: MetricasAds) {
  return { cpa: m.aquisicoes > 0 ? m.investimento / m.aquisicoes : null, cpl: m.leads > 0 ? m.investimento / m.leads : null,
    cpc: m.cliques > 0 ? m.investimento / m.cliques : null, ctr: m.impressoes > 0 ? m.cliques / m.impressoes * 100 : null,
    cpm: m.impressoes > 0 ? m.investimento / m.impressoes * 1000 : null, roas: m.investimento > 0 ? m.receita / m.investimento : null };
}
export function intervaloAds(periodo: PeriodoAds, fuso = 'America/Sao_Paulo', agora = new Date()) {
  const ate = agora.toLocaleDateString('en-CA', { timeZone: fuso });
  const inicio = new Date(`${ate}T12:00:00Z`);
  if (periodo === 'mes') inicio.setUTCDate(1);
  else inicio.setUTCDate(inicio.getUTCDate() - Number(periodo) + 1);
  return { desde: inicio.toISOString().slice(0, 10), ate };
}
export const dinheiroAds = (valor: number | null, moeda = 'BRL') => valor === null ? '—' : valor.toLocaleString('pt-BR', { style: 'currency', currency: moeda, maximumFractionDigits: 2 });
export const numeroAds = (valor: number) => valor.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
export const statusAds: Record<string, string> = { ACTIVE: 'Ativa', PAUSED: 'Pausada', ARCHIVED: 'Arquivada', DELETED: 'Excluída', UNKNOWN: 'Não informado' };
