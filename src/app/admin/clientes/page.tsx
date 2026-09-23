import { SeletorPeriodo } from '@/components/admin/periodo';
import { TabelaLojas } from '@/components/admin/tabela-lojas';
import { carregarPainel, paraPeriodo, PERIODOS } from '@/lib/admin';

export default async function ClientesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const periodo = paraPeriodo((await searchParams).periodo);
  const { lojas } = await carregarPainel(periodo);

  return <>
    <div className="ws-page-heading"><div><p className="ws-overline">ZLO AUTOGROWTH / ADMINISTRAÇÃO</p><h1>Clientes</h1><p>{lojas.length} lojas cadastradas. Gasto de IA: {PERIODOS[periodo].toLowerCase()}.</p></div><SeletorPeriodo atual={periodo} base="/admin/clientes"/></div>
    <section className="ws-card adm-secao"><TabelaLojas lojas={lojas} mensal={periodo === 'mes'}/></section>
  </>;
}
