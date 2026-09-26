import { Bot, Sparkles } from 'lucide-react';
import { GraficoUso } from '@/components/admin/grafico-uso';
import { SeletorPeriodo } from '@/components/admin/periodo';
import { TabelaLojas } from '@/components/admin/tabela-lojas';
import { CORES, ROTULOS, tokens, usd } from '@/components/admin/formato';
import { carregarPainel, paraPeriodo, PERIODOS } from '@/lib/admin';

export default async function GastoDiarioPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const periodo = paraPeriodo((await searchParams).periodo);
  const { lojas, uso, desde } = await carregarPainel(periodo);

  const soma = (f: (l: typeof lojas[number]) => number) => lojas.reduce((n, l) => n + f(l), 0);
  const custoAssistente = soma(l => l.custo_assistente);
  const custoAgente = soma(l => l.custo_agente);
  const total = custoAssistente + custoAgente;
  const topo = [...lojas].sort((a, b) => (b.custo_agente + b.custo_assistente) - (a.custo_agente + a.custo_assistente)).filter(l => l.custo_agente + l.custo_assistente > 0);

  return <>
    <div className="ws-page-heading"><div><p className="ws-overline">IA</p><h1>Gasto diário</h1><p>Consumo de IA por dia, por origem e por cliente — {PERIODOS[periodo].toLowerCase()}: {usd(total)}.</p></div><SeletorPeriodo atual={periodo} base="/admin/gasto"/></div>

    <div className="adm-grade-2">
      {([['assistente', custoAssistente, soma(l => l.tokens_assistente), Sparkles], ['agente', custoAgente, soma(l => l.tokens_agente), Bot]] as const).map(([origem, custo, tk, Icon]) =>
        <article className="ws-card adm-origem" key={origem}>
          <span className="adm-marca" style={{ background: CORES[origem] }}/>
          <div><p><Icon size={15}/> {ROTULOS[origem]}</p><strong>{usd(custo)}</strong><small>{tokens(tk)} tokens · {total > 0 ? Math.round(custo / total * 100) : 0}% do gasto total de IA</small></div>
        </article>)}
    </div>

    <section className="ws-card adm-secao">
      <div className="ws-card-header"><div><h2>Gasto diário com IA</h2><p>Custo em dólar calculado pelo preço de cada modelo no momento da chamada.</p></div></div>
      <GraficoUso pontos={uso} desde={desde}/>
    </section>

    <section className="ws-card adm-secao">
      <div className="ws-card-header"><div><h2>Consumo por cliente</h2><p>Todos os clientes com gasto de IA no período.</p></div></div>
      {topo.length ? <TabelaLojas lojas={topo} mensal={periodo === 'mes'}/> : <p className="ws-hint adm-vazio">Nenhum consumo de IA registrado no período.</p>}
    </section>
  </>;
}
