'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, BadgeDollarSign, BarChart3, Eye, Megaphone, MousePointer2, Target, Users } from 'lucide-react';
import { dinheiroAds, indicadoresAds, intervaloAds, metricasVazias, numeroAds, PERIODOS_ADS, somarAds, statusAds, type DiaAds, type PeriodoAds, type RelatorioAds } from '@/lib/ads';

const dataCurta = (dia: string) => new Date(`${dia}T12:00:00Z`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const percentual = (n: number | null) => n === null ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

export function PainelAds({ relatorio, periodo, base, janela, admin = false }: {
  relatorio: RelatorioAds; periodo: PeriodoAds; base: string; janela: ReturnType<typeof intervaloAds>; admin?: boolean;
}) {
  const { conta, campanhas, diario } = relatorio;
  const [busca, setBusca] = useState('');
  const total = somarAds(diario);
  const indicadores = indicadoresAds(total);
  const moeda = conta?.moeda ?? 'BRL';
  const temDados = diario.length > 0;
  const moedaOuVazio = (n: number | null) => temDados ? dinheiroAds(n, moeda) : '—';
  const numeroOuVazio = (n: number) => temDados ? numeroAds(n) : '—';
  const exibidas = campanhas.filter(c => c.nome.toLocaleLowerCase('pt-BR').includes(busca.toLocaleLowerCase('pt-BR')));
  const cards = [
    { titulo: 'Investimento', valor: moedaOuVazio(total.investimento), detalhe: 'Gasto no período selecionado', icon: BadgeDollarSign },
    { titulo: 'Leads', valor: numeroOuVazio(total.leads), detalhe: 'Contatos atribuídos pela Meta', icon: Users },
    { titulo: 'CPL', valor: moedaOuVazio(indicadores.cpl), detalhe: 'Custo por lead', icon: Target },
    { titulo: 'CPA', valor: moedaOuVazio(indicadores.cpa), detalhe: 'Custo por compra registrada na Meta', icon: ArrowUpRight },
  ];
  return <div className="ads-painel">
    <div className="ads-toolbar">
      <div className="ads-origem"><span className="ads-meta-mark" aria-hidden="true">∞</span><div><strong>Meta Ads</strong><span>{conta?.nome || (conta ? `Conta ${conta.conta_id}` : 'Conta ainda não vinculada')}</span></div></div>
      <nav className="ads-periodos" aria-label="Período das métricas">{Object.entries(PERIODOS_ADS).map(([id, nome]) => <Link key={id} href={`${base}${base.includes('?') ? '&' : '?'}periodo=${id}`} aria-current={periodo === id ? 'page' : undefined}>{nome}</Link>)}</nav>
    </div>
    <div className="ads-contexto"><span><Eye size={14}/>{admin ? 'Visão da loja' : 'Acompanhamento · somente leitura'}</span><span>{dataCurta(janela.desde)} — {dataCurta(janela.ate)} · {conta?.fuso ?? 'America/Sao_Paulo'}</span></div>
    <div className="ads-kpis">{cards.map(({ titulo, valor, detalhe, icon: Icon }) => <article className="ws-card ads-kpi" key={titulo}><div><span>{titulo}</span><Icon size={17}/></div><strong>{valor}</strong><small>{detalhe}</small></article>)}</div>
    {conta?.sincronizado_em && conta.dados_desde && conta.dados_desde > janela.desde && <p className="ws-info">Os dados disponíveis começam em {dataCurta(conta.dados_desde)}. O período está parcialmente coberto.</p>}
    {!temDados ? <section className="ws-card ads-vazio"><span className="ads-vazio-icone"><Megaphone size={28}/></span><h2>{!conta ? 'Seus anúncios, em um só lugar' : !conta.sincronizado_em ? 'Aguardando a primeira sincronização' : 'Sem atividade neste período'}</h2><p>{!conta ? 'A equipe de marketing vinculará a conta de anúncios para você acompanhar os resultados aqui.' : !conta.sincronizado_em ? 'Assim que a equipe sincronizar a conta Meta, os indicadores aparecerão neste painel.' : 'A Meta não retornou métricas de campanhas para as datas selecionadas.'}</p></section>
      : <div className="ads-desempenho"><section className="ws-card ads-grafico-card"><div className="ws-card-header"><div><h2>Investimento ao longo do tempo</h2><p>Distribuição diária · {moeda}</p></div><BarChart3 size={18}/></div><GraficoAds diario={diario} janela={janela} moeda={moeda}/></section><section className="ws-card ads-eficiencia"><div><p className="ws-overline">EFICIÊNCIA</p><h2>Da atenção à conversão</h2></div><dl>{[
        ['Impressões', numeroOuVazio(total.impressoes)], ['Cliques no link', numeroOuVazio(total.cliques)], ['CTR de link', percentual(indicadores.ctr)],
        ['CPC de link', moedaOuVazio(indicadores.cpc)], ['CPM', moedaOuVazio(indicadores.cpm)], ['Conversas iniciadas', numeroOuVazio(total.conversas)],
        ['Compras na Meta', numeroOuVazio(total.aquisicoes)], ['ROAS de compras', indicadores.roas === null ? '—' : `${indicadores.roas.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}x`],
      ].map(([rotulo, valor]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{valor}</dd></div>)}</dl></section></div>}
    <section className="ws-card ads-campanhas"><div className="ws-card-header"><div><h2>Desempenho por campanha</h2><p>{campanhas.length} {campanhas.length === 1 ? 'campanha com atividade' : 'campanhas com atividade'} no período</p></div><label className="ads-busca"><MousePointer2 size={14}/><input type="search" aria-label="Buscar campanha" placeholder="Buscar campanha…" value={busca} onChange={e => setBusca(e.target.value)}/></label></div><div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Campanha</th><th>Status na sincronização</th><th>Investimento</th><th>Leads</th><th>CPL</th><th>CPA</th><th>CTR de link</th></tr></thead><tbody>{exibidas.map(c => { const m = indicadoresAds(c); return <tr key={c.campanha_id}><td><strong>{c.nome}</strong><small>ID {c.campanha_id}</small></td><td><span className={`ws-tag ${c.status === 'ACTIVE' ? 'green' : ''}`}>{statusAds[c.status] ?? c.status}</span></td><td className="ws-money">{dinheiroAds(c.investimento, moeda)}</td><td>{numeroAds(c.leads)}</td><td>{dinheiroAds(m.cpl, moeda)}</td><td>{dinheiroAds(m.cpa, moeda)}</td><td>{percentual(m.ctr)}</td></tr>; })}{!exibidas.length && <tr><td colSpan={7} className="ads-tabela-vazia">{busca ? 'Nenhuma campanha corresponde à busca.' : 'Nenhuma campanha com dados neste período.'}</td></tr>}</tbody></table></div></section>
    {(conta?.meta_mensal != null || conta?.observacoes) && <section className="ws-card ads-notas"><div><p className="ws-overline">PLANEJAMENTO DA EQUIPE</p><h2>Acompanhamento de marketing</h2></div>{conta.meta_mensal != null && <div><span>Meta mensal de investimento</span><strong>{dinheiroAds(conta.meta_mensal, moeda)}</strong><small>Referência de planejamento da equipe</small></div>}{conta.observacoes && <p>{conta.observacoes}</p>}</section>}
    <footer className="ads-rodape"><p>{conta?.sincronizado_em ? `Última sincronização: ${new Date(conta.sincronizado_em).toLocaleString('pt-BR', { timeZone: conta.fuso })}` : 'Aguardando dados da Meta.'}</p><p>CPA = investimento ÷ compras registradas na Meta. CPL = investimento ÷ leads. CTR e CPC consideram cliques no link. Os resultados seguem a atribuição dos conjuntos de anúncios e podem ser revisados pela Meta; não representam necessariamente vendas concluídas no CRM.</p></footer>
  </div>;
}

function GraficoAds({ diario, janela, moeda }: { diario: DiaAds[]; janela: { desde: string; ate: string }; moeda: string }) {
  const [foco, setFoco] = useState<string | null>(null);
  const mapa = new Map(diario.map(d => [d.dia, d]));
  const dias: DiaAds[] = [];
  for (let d = new Date(`${janela.desde}T12:00:00Z`); d.toISOString().slice(0, 10) <= janela.ate; d = new Date(d.getTime() + 86400000)) {
    const dia = d.toISOString().slice(0, 10); dias.push(mapa.get(dia) ?? { dia, ...metricasVazias() });
  }
  const atual = dias.find(d => d.dia === foco) ?? dias[dias.length - 1];
  const max = Math.max(...dias.map(d => d.investimento), 1);
  const largura = Math.max(640, dias.length * 13 + 90), passo = (largura - 90) / dias.length;
  return <div className="ads-grafico"><div className="ads-grafico-scroll"><svg viewBox={`0 0 ${largura} 220`} style={{ minWidth: largura }} role="group" aria-label="Investimento diário. Use Tab e as setas para explorar as barras.">
    {[0, .5, 1].map(p => <g key={p}><line x1={70} x2={largura - 10} y1={180 - p * 150} y2={180 - p * 150}/><text x={60} y={184 - p * 150} textAnchor="end">{numeroAds(max * p)}</text></g>)}
    {dias.map((d, i) => <g key={d.dia}><rect x={70 + i * passo + passo * .2} y={180 - d.investimento / max * 150} width={passo * .6} height={d.investimento / max * 150} rx={3} className={atual?.dia === d.dia ? 'ads-barra is-active' : 'ads-barra'}/>{i % Math.ceil(dias.length / 6) === 0 && <text x={70 + i * passo + passo / 2} y={208} textAnchor="middle">{dataCurta(d.dia)}</text>}<rect className="ads-alvo" x={70 + i * passo} y={10} width={passo} height={180} fill="transparent" tabIndex={atual?.dia === d.dia ? 0 : -1} role="button" aria-label={`${dataCurta(d.dia)}: ${dinheiroAds(d.investimento, moeda)}`} onFocus={() => setFoco(d.dia)} onMouseEnter={() => setFoco(d.dia)} onClick={() => setFoco(d.dia)} onKeyDown={e => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      e.currentTarget.ownerSVGElement?.querySelectorAll<SVGRectElement>('.ads-alvo')[Math.max(0, Math.min(dias.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))]?.focus();
    }}/></g>)}
  </svg></div>{atual && <div className="ads-grafico-legenda"><span>{dataCurta(atual.dia)}</span><strong>{dinheiroAds(atual.investimento, moeda)}</strong><span>{numeroAds(atual.leads)} leads</span></div>}</div>;
}
