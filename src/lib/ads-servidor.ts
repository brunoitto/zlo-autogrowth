import { clienteServidor } from './supabase/server';
import { intervaloAds, type PeriodoAds, type RelatorioAds } from './ads';
export async function carregarAds(loja: string, periodo: PeriodoAds) {
  const supabase = await clienteServidor();
  const { data: conta, error: erroConta } = await supabase.from('ads_contas').select('*').eq('loja_id', loja).maybeSingle();
  if (erroConta) throw new Error('Não foi possível carregar a conta de anúncios.');
  const janela = intervaloAds(periodo, conta?.fuso);
  const { data, error } = await supabase.rpc('ads_relatorio', { p_loja: loja, p_desde: janela.desde, p_ate: janela.ate });
  if (error || !data) throw new Error('Não foi possível carregar as métricas de anúncios.');
  return { relatorio: data as unknown as RelatorioAds, janela };
}
