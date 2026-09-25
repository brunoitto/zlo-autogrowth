import type { Metadata } from 'next';
import { PainelAds } from '@/components/ads/painel';
import { periodoAds } from '@/lib/ads';
import { carregarAds } from '@/lib/ads-servidor';
import '@/components/ads/ads.css';
import { notFound } from 'next/navigation';
import { Workspace } from '@/components/workspace/workspace';
import { navigation } from '@/components/workspace/data';
import { exigirLoja } from '@/lib/sessao';
import { carregarWorkspace } from '@/lib/dados';
import '../workspace.css';
import '../estoque.css';
import '../conhecimento.css';

export const metadata: Metadata = { title: 'ZLO AutoGrowth | Workspace', robots: { index: false, follow: false } };

export default async function DashboardPage({ params, searchParams }: { params: Promise<{ section?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { section } = await params;
  const current = section?.join('/') || 'inicio';
  if (!navigation.some(group => group.items.some(item => item.id === current))) notFound();

  // A checagem vive aqui, não só no proxy: é esta página que lê os dados.
  const loja = await exigirLoja();
  const estadoInicial = await carregarWorkspace(loja);

  let adsContent;
  if (current === 'ads') {
    const periodo = periodoAds((await searchParams).periodo);
    const dados = await carregarAds(loja.id, periodo).catch(() => null);
    adsContent = dados ? <PainelAds relatorio={dados.relatorio} periodo={periodo} janela={dados.janela} base="/dashboard/ads"/>
      : <p className="ws-erro">Não foi possível carregar as métricas de anúncios. Atualize a página para tentar novamente.</p>;
  }
  return <Workspace section={current} estadoInicial={estadoInicial} adsContent={adsContent}/>;
}
