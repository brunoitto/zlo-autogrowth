/** Integração exclusiva do servidor. A credencial nunca chega ao workspace. */
if (typeof window !== 'undefined') throw new Error('Meta Ads só pode ser acessado pelo servidor.');

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from './supabase/types';
import { intervaloAds, type ContaAds, type LinhaAds } from './ads';
import { normalizarInsight, type InsightMeta } from './meta-ads-metricas';

export const metaAdsConfigurado = () => Boolean(process.env.META_ADS_ACCESS_TOKEN);
type Pagina<T> = { data: T[]; paging?: { next?: string; cursors?: { after?: string } } };

async function meta<T>(caminho: string, parametros: Record<string, string> = {}, prazo = Date.now() + 90_000): Promise<T> {
  const token = process.env.META_ADS_ACCESS_TOKEN;
  if (!token) throw new Error('A conexão com a Meta precisa ser configurada pela equipe ZLO.');
  const versao = process.env.META_GRAPH_API_VERSION || 'v26.0';
  if (!/^v\d+\.\d+$/.test(versao)) throw new Error('Versão da API Meta inválida.');
  const url = new URL(`https://graph.facebook.com/${versao}/${caminho}`);
  for (const [k, v] of Object.entries(parametros)) url.searchParams.set(k, v);
  if (Date.now() >= prazo) throw new Error('A sincronização demorou mais que o esperado. O histórico anterior foi preservado.');
  let resposta: Response;
  try {
    resposta = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(Math.max(1, Math.min(25_000, prazo - Date.now()))) });
  } catch { throw new Error('A Meta não respondeu a tempo. Tente sincronizar novamente.'); }
  const json = await resposta.json().catch(() => null);
  if (!resposta.ok || json?.error) {
    if (json?.error?.code === 190) throw new Error('A credencial da Meta expirou ou é inválida. A equipe ZLO precisa renová-la.');
    if ([10, 200].includes(json?.error?.code)) throw new Error('A credencial da Meta não tem acesso a esta conta de anúncios.');
    throw new Error('Não foi possível consultar a Meta. Confira o ID da conta e as permissões da conexão.');
  }
  if (!json) throw new Error('Resposta inválida da Meta.');
  return json as T;
}

async function paginar<T>(caminho: string, parametros: Record<string, string>, prazo: number): Promise<T[]> {
  const linhas: T[] = [];
  let after = '';
  for (let pagina = 0; pagina < 100; pagina++) {
    const resultado = await meta<Pagina<T>>(caminho, { ...parametros, limit: '500', ...(after ? { after } : {}) }, prazo);
    if (!Array.isArray(resultado.data)) throw new Error('A Meta retornou um relatório inválido.');
    linhas.push(...resultado.data);
    if (!resultado.paging?.next) return linhas;
    const proximo = resultado.paging.cursors?.after;
    if (!proximo || proximo === after) throw new Error('A Meta não concluiu a paginação. Nenhum dado foi substituído.');
    after = proximo;
  }
  throw new Error('Esta conta excede o limite de leitura. Nenhum dado foi substituído.');
}

export async function sincronizarContaAds(supabase: SupabaseClient<Database>, conta: ContaAds) {
  if (!/^\d{5,30}$/.test(conta.conta_id)) throw new Error('Conta de anúncios inválida.');
  const caminho = `act_${conta.conta_id}`;
  const prazo = Date.now() + 90_000;
  const info = await meta<{ account_id: string; name: string; currency: string; timezone_name: string }>(caminho, { fields: 'account_id,name,currency,timezone_name' }, prazo);
  if (info.account_id !== conta.conta_id || !/^[A-Z]{3}$/.test(info.currency) || !info.timezone_name) throw new Error('A Meta retornou uma conta inválida.');
  const janela = intervaloAds('90', info.timezone_name);
  const [campanhas, insights] = await Promise.all([
    paginar<{ id: string; effective_status: string }>(`${caminho}/campaigns`, { fields: 'id,effective_status' }, prazo),
    paginar<InsightMeta>(`${caminho}/insights`, {
      fields: 'campaign_id,campaign_name,date_start,spend,impressions,inline_link_clicks,actions,action_values',
      level: 'campaign', time_increment: '1', time_range: JSON.stringify({ since: janela.desde, until: janela.ate }),
      use_unified_attribution_setting: 'true', action_report_time: 'impression',
    }, prazo),
  ]);
  const estados = new Map(campanhas.map(c => [c.id, c.effective_status]));
  const linhas: LinhaAds[] = insights.map(i => normalizarInsight(i, estados.get(i.campaign_id) ?? 'UNKNOWN'));
  if (linhas.some(l => l.dia < janela.desde || l.dia > janela.ate)) throw new Error('A Meta retornou datas fora do período solicitado.');
  const { error } = await supabase.rpc('ads_gravar_sincronizacao', {
    p_loja: conta.loja_id, p_conta: conta.conta_id, p_nome: info.name, p_moeda: info.currency, p_fuso: info.timezone_name,
    p_desde: janela.desde, p_ate: janela.ate, p_linhas: linhas as unknown as Json,
  });
  if (error) throw new Error('Não foi possível salvar a sincronização. O histórico anterior foi preservado.');
}
