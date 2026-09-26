import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Financeiro } from '@/components/admin/financeiro';
import { carregarFinanceiro } from '@/lib/admin';
import { mesAtual, nomeDoMes, paraMes, somarMes } from '@/lib/financeiro';

export default async function FinanceiroPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const mes = paraMes((await searchParams).mes);
  const { lancamentos, lojas } = await carregarFinanceiro(mes);
  const link = (m: string) => m === mesAtual() ? '/admin/financeiro' : `/admin/financeiro?mes=${m}`;

  return <>
    <div className="ws-page-heading"><div><p className="ws-overline">BIG BOSS</p><h1>Financeiro</h1><p>Mensalidades, implementações e demais entradas e saídas da ZLO.</p></div>
      <nav className="adm-filtros fin-meses" aria-label="Mês">
        <Link href={link(somarMes(mes, -1))} aria-label="Mês anterior"><ChevronLeft size={15}/></Link>
        <span className="fin-mes">{nomeDoMes(mes)}</span>
        <Link href={link(somarMes(mes, 1))} aria-label="Próximo mês"><ChevronRight size={15}/></Link>
        {mes !== mesAtual() && <Link href="/admin/financeiro">Hoje</Link>}
      </nav>
    </div>
    <Financeiro key={mes} lancamentos={lancamentos} lojas={lojas} mes={mes}/>
  </>;
}
