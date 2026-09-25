import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Workspace } from '@/components/workspace/workspace';
import { navigation } from '@/components/workspace/data';
import { exigirLoja } from '@/lib/sessao';
import { carregarWorkspace } from '@/lib/dados';
import '../workspace.css';
import '../estoque.css';
import '../conhecimento.css';

export const metadata: Metadata = { title: 'ZLO AutoGrowth | Workspace', robots: { index: false, follow: false } };

export default async function DashboardPage({ params }: { params: Promise<{ section?: string[] }> }) {
  const { section } = await params;
  const current = section?.join('/') || 'inicio';
  if (!navigation.some(group => group.items.some(item => item.id === current))) notFound();

  // A checagem vive aqui, não só no proxy: é esta página que lê os dados.
  const loja = await exigirLoja();
  const estadoInicial = await carregarWorkspace(loja);

  return <Workspace section={current} estadoInicial={estadoInicial} />;
}
