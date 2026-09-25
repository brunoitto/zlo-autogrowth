import { exigirAdmin } from '@/lib/admin';
import { periodoAds } from '@/lib/ads';
import { carregarAds } from '@/lib/ads-servidor';
import { metaAdsConfigurado } from '@/lib/meta-ads';
import { PainelAds } from '@/components/ads/painel';
import { GestaoAds } from '@/components/ads/gestao';
import '@/components/ads/ads.css';

export const maxDuration = 300;

export default async function AdsAdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const periodo = periodoAds(params.periodo);
  const { supabase } = await exigirAdmin();
  const { data: lojas, error } = await supabase.rpc('admin_lojas', { p_desde: new Date().toISOString() });
  if (error) return <p className="ws-erro">Não foi possível carregar as lojas. Atualize a página para tentar novamente.</p>;
  const escolhida = lojas?.find(l => l.id === params.loja);
  const dados = escolhida ? await carregarAds(escolhida.id, periodo).catch(() => null) : null;
  const conteudo = escolhida ? dados
    ? <><GestaoAds key={`${escolhida.id}-${dados.relatorio.conta?.conta_id ?? 'nova'}`} loja={escolhida.id} conta={dados.relatorio.conta} configurado={metaAdsConfigurado()}/><PainelAds relatorio={dados.relatorio} periodo={periodo} janela={dados.janela} base={`/admin/ads?loja=${escolhida.id}`} admin/></>
    : <p className="ws-erro">Não foi possível carregar o painel Ads. Atualize a página para tentar novamente.</p>
    : null;
  return <>
    <div className="ws-page-heading"><div><p className="ws-overline">MARKETING · META ADS</p><h1>Ads</h1><p>Acompanhe os resultados de cada loja e gerencie o planejamento de mídia.</p></div></div>
    <form className="ads-loja-filtro" action="/admin/ads"><label>Cliente<select name="loja" defaultValue={escolhida?.id ?? ''} required><option value="" disabled>Selecione uma loja</option>{lojas?.map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></label><input name="periodo" type="hidden" value={periodo}/><button className="ws-button" type="submit">Abrir painel</button></form>
    {conteudo ?? <section className="ws-card ads-vazio"><h2>Uma visão de mídia para cada cliente</h2><p>Selecione uma loja para consultar campanhas, vincular a conta Meta e editar o planejamento que será exibido ao lojista.</p></section>}
  </>;
}
