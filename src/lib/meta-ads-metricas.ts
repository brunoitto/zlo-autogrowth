import type { LinhaAds } from './ads';
export type AcaoMeta = { action_type: string; value: string };
export type InsightMeta = { campaign_id: string; campaign_name: string; date_start: string; spend: string; impressions: string; inline_link_clicks?: string; actions?: AcaoMeta[]; action_values?: AcaoMeta[] };
const numero = (valor: string | undefined) => {
  const n = valor === undefined ? 0 : Number(valor);
  if (!Number.isFinite(n) || n < 0) throw new Error('Métrica inválida recebida da Meta.');
  return n;
};
// A Meta pode retornar totais e subtipos sobrepostos. Usa o primeiro total
// disponível, nunca soma "lead" + "onsite_conversion.lead_grouped".
function acao(linhas: AcaoMeta[] | undefined, tipos: string[]) {
  for (const tipo of tipos) {
    const linha = linhas?.find(a => a.action_type === tipo);
    if (linha) return numero(linha.value);
  }
  return 0;
}
export function normalizarInsight(i: InsightMeta, status: string): LinhaAds {
  if (!/^\d{5,30}$/.test(i.campaign_id) || !/^\d{4}-\d{2}-\d{2}$/.test(i.date_start) || typeof i.campaign_name !== 'string') throw new Error('Campanha inválida recebida da Meta.');
  return {
    campanha_id: i.campaign_id, nome: i.campaign_name, dia: i.date_start, status,
    investimento: numero(i.spend), impressoes: numero(i.impressions), cliques: numero(i.inline_link_clicks),
    leads: acao(i.actions, ['lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead']),
    aquisicoes: acao(i.actions, ['omni_purchase', 'purchase', 'offsite_conversion.fb_pixel_purchase']),
    receita: acao(i.action_values, ['omni_purchase', 'purchase', 'offsite_conversion.fb_pixel_purchase']),
    conversas: acao(i.actions, ['onsite_conversion.messaging_conversation_started_7d']),
  };
}
