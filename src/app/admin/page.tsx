import Link from 'next/link';
import { ArrowUpRight, Bot, Building2, MessageCircle, Sparkles, Wallet } from 'lucide-react';
import { GraficoUso } from '@/components/admin/grafico-uso';
import { SeletorPeriodo } from '@/components/admin/periodo';
import { TabelaLojas } from '@/components/admin/tabela-lojas';
import { CORES, ROTULOS, tokens, usd } from '@/components/admin/formato';
import { carregarPainel, paraPeriodo, PERIODOS } from '@/lib/admin';

export default async function AdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const periodo = paraPeriodo((await searchParams).periodo);
  const { lojas, uso, desde } = await carregarPainel(periodo);

  const ativas = lojas.filter(l => l.ativa);
  const novas = lojas.filter(l => new Date(l.criada_em) >= new Date(desde)).length;
  const soma = (f: (l: typeof lojas[number]) => number) => lojas.reduce((n, l) => n + f(l), 0);
  const custoAssistente = soma(l => l.custo_assistente);
  const custoAgente = soma(l => l.custo_agente);
  const topo = [...lojas].sort((a, b) => (b.custo_agente + b.custo_assistente) - (a.custo_agente + a.custo_assistente)).filter(l => l.custo_agente + l.custo_assistente > 0);

  const stats = [
    { rotulo: 'Clientes ativos', valor: String(ativas.length), nota: `${lojas.length} cadastrados · ${novas} novos no período`, icon: Building2 },
    { rotulo: 'Agentes de IA ativos', valor: String(lojas.filter(l => l.agente_ativo).length), nota: `${lojas.filter(l => l.agente_liberado).length} liberados pela ZLO`, icon: Bot },
    { rotulo: 'WhatsApp conectado', valor: String(lojas.filter(l => l.whatsapp_status === 'conectado').length), nota: `de ${ativas.length} clientes ativos`, icon: MessageCircle },
    { rotulo: 'Gasto com IA', valor: usd(custoAssistente + custoAgente), nota: PERIODOS[periodo], icon: Wallet },
  ];

  return <>
    <div className="ws-page-heading"><div><p className="ws-overline">ZLO AUTOGROWTH / ADMINISTRAÇÃO</p><h1>Visão geral</h1><p>Clientes, consumo de IA e liberação de agentes em um só lugar.</p></div><SeletorPeriodo atual={periodo} base="/admin"/></div>

    <section className="ws-stats">{stats.map(({ rotulo, valor, nota, icon: Icon }) => <article className="ws-stat" key={rotulo}><div><span>{rotulo}</span><Icon size={17}/></div><strong>{valor}</strong><p>{nota}</p></article>)}</section>

    <div className="adm-grade-2">
      {([['assistente', custoAssistente, soma(l => l.tokens_assistente), Sparkles], ['agente', custoAgente, soma(l => l.tokens_agente), Bot]] as const).map(([origem, custo, tk, Icon]) =>
        <article className="ws-card adm-origem" key={origem}>
          <span className="adm-marca" style={{ background: CORES[origem] }}/>
          <div><p><Icon size={15}/> {ROTULOS[origem]}</p><strong>{usd(custo)}</strong><small>{tokens(tk)} tokens · {custoAssistente + custoAgente > 0 ? Math.round(custo / (custoAssistente + custoAgente) * 100) : 0}% do gasto</small></div>
        </article>)}
    </div>

    <section className="ws-card adm-secao">
      <div className="ws-card-header"><div><h2>Gasto diário com IA</h2><p>Custo em dólar calculado pelo preço de cada modelo no momento da chamada.</p></div></div>
      <GraficoUso pontos={uso} desde={desde}/>
    </section>

    <section className="ws-card adm-secao">
      <div className="ws-card-header"><div><h2>Maiores consumidores</h2><p>Clientes com mais gasto de IA no período.</p></div><Link className="ws-button secondary" href="/admin/clientes">Todos os clientes <ArrowUpRight size={15}/></Link></div>
      {topo.length ? <TabelaLojas lojas={topo} limite={8} mensal={periodo === 'mes'}/> : <p className="ws-hint adm-vazio">Nenhum consumo de IA registrado no período.</p>}
    </section>
  </>;
}
