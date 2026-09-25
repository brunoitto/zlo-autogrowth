'use client';

import { useState } from 'react';
import { CORES, ROTULOS, tokens, usd } from './formato';

type Ponto = { dia: string; origem: string; tokens: number; custo: number };
type Dia = { dia: string; assistente: number; agente: number; tokensAssistente: number; tokensAgente: number };

const ALTURA = 260;
const MARGEM = { topo: 20, base: 36, esquerda: 88 };

/** Preenche os dias sem consumo com zero: um buraco no eixo X esconderia que
 * o dia existiu e não gastou nada. */
function montarDias(pontos: Ponto[], desde: string): Dia[] {
  const porDia = new Map<string, Dia>();
  const inicio = new Date(desde);
  const hoje = new Date();
  for (let d = new Date(inicio); d <= hoje; d = new Date(d.getTime() + 86_400_000)) {
    const chave = d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    porDia.set(chave, { dia: chave, assistente: 0, agente: 0, tokensAssistente: 0, tokensAgente: 0 });
  }
  for (const p of pontos) {
    const dia = porDia.get(p.dia) ?? { dia: p.dia, assistente: 0, agente: 0, tokensAssistente: 0, tokensAgente: 0 };
    if (p.origem === 'agente') { dia.agente += p.custo; dia.tokensAgente += p.tokens; }
    else { dia.assistente += p.custo; dia.tokensAssistente += p.tokens; }
    porDia.set(p.dia, dia);
  }
  return [...porDia.values()].sort((a, b) => a.dia.localeCompare(b.dia));
}

const rotuloDia = (dia: string) => new Date(`${dia}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });

/** Escala "redonda" para o eixo Y: 1, 2 ou 5 vezes uma potência de 10. */
function teto(valor: number) {
  if (valor <= 0) return 1;
  const base = 10 ** Math.floor(Math.log10(valor));
  return [1, 2, 5, 10].map(m => m * base).find(v => v >= valor)!;
}

export function GraficoUso({ pontos, desde }: { pontos: Ponto[]; desde: string }) {
  const dias = montarDias(pontos, desde);
  const [foco, setFoco] = useState<number | null>(null);
  const maximo = teto(Math.max(...dias.map(d => d.assistente + d.agente), 0));
  const largura = Math.max(dias.length * 24 + MARGEM.esquerda, 640);
  const areaX = largura - MARGEM.esquerda - 24;
  const passo = areaX / Math.max(dias.length, 1);
  const barra = Math.max(Math.min(passo * 0.55, 32), 3);
  const y = (v: number) => MARGEM.topo + (ALTURA - MARGEM.topo - MARGEM.base) * (1 - v / maximo);
  const base = y(0);
  const marcasX = Math.max(1, Math.ceil(dias.length / 7));
  const semDados = dias.every(d => d.assistente + d.agente === 0);
  const total = dias.reduce((n, d) => n + d.assistente + d.agente, 0);
  const totalTokens = dias.reduce((n, d) => n + d.tokensAssistente + d.tokensAgente, 0);
  const atual = dias[foco ?? dias.length - 1];

  return <div className="adm-grafico">
    <div className="adm-grafico-resumo">
      <div><span>Total no período</span><strong>{usd(total)}</strong><small>{tokens(totalTokens)} tokens consumidos</small></div>
      <div><span>Média diária</span><strong>{usd(total / Math.max(dias.length, 1))}</strong><small>{dias.length} {dias.length === 1 ? 'dia no período' : 'dias no período'}</small></div>
    </div>
    <div className="adm-grafico-toolbar">
      <span>Gastos em US$</span>
      <div className="adm-legenda">
        {(['assistente', 'agente'] as const).map(o => <span key={o}><i style={{ background: CORES[o] }}/>{ROTULOS[o]}</span>)}
      </div>
    </div>
    <div className="adm-grafico-area">
      <div className="adm-grafico-scroll">
      <svg style={{ minWidth: largura }} viewBox={`0 0 ${largura} ${ALTURA}`} role="group" aria-label={`Custo diário de IA no período: ${usd(total)} no total. A tabela abaixo traz os valores por dia.`}>
        {[0, 0.25, 0.5, 0.75, 1].map(f => <g key={f}>
          <line x1={MARGEM.esquerda} x2={largura - 24} y1={y(maximo * f)} y2={y(maximo * f)} className="adm-grade"/>
          <text x={MARGEM.esquerda - 8} y={y(maximo * f) + 3} textAnchor="end" className="adm-eixo">{usd(maximo * f)}</text>
        </g>)}
        {dias.map((d, i) => {
          const x = MARGEM.esquerda + i * passo + (passo - barra) / 2;
          const topoAssistente = y(d.assistente);
          const topoAgente = y(d.assistente + d.agente);
          // 2px de respiro entre os segmentos empilhados.
          const alturaAgente = d.agente > 0 ? Math.max(base - topoAgente - (base - topoAssistente) - (d.assistente > 0 ? 2 : 0), 1) : 0;
          return <g key={d.dia}>
            {foco === i && <rect x={MARGEM.esquerda + i * passo} y={MARGEM.topo} width={passo} height={base - MARGEM.topo} className="adm-foco"/>}
            {d.assistente > 0 && <path d={barraArredondada(x, topoAssistente, barra, Math.max(base - topoAssistente, 1), d.agente === 0)} fill={CORES.assistente}/>}
            {d.agente > 0 && <path d={barraArredondada(x, topoAgente, barra, alturaAgente, true)} fill={CORES.agente}/>}
            {i % marcasX === 0 && <text x={x + barra / 2} y={ALTURA - 6} textAnchor="middle" className="adm-eixo">{rotuloDia(d.dia)}</text>}
            {/* Alvo de hover maior que a barra, cobrindo a coluna inteira. */}
            <rect x={MARGEM.esquerda + i * passo} y={0} width={passo} height={ALTURA} fill="transparent" className="adm-grafico-alvo" role="button" aria-label={`${rotuloDia(d.dia)}: ${usd(d.assistente + d.agente)}, ${tokens(d.tokensAssistente + d.tokensAgente)} tokens`} onMouseEnter={() => setFoco(i)} onClick={() => setFoco(i)} onFocus={() => setFoco(i)} onKeyDown={e => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                const proximo = e.key === 'ArrowRight' ? i + 1 : i - 1;
                const alvos = e.currentTarget.ownerSVGElement?.querySelectorAll<SVGRectElement>('.adm-grafico-alvo');
                alvos?.[Math.max(0, Math.min(dias.length - 1, proximo))]?.focus();
              }
            }} tabIndex={i === (foco ?? dias.length - 1) ? 0 : -1}/>
          </g>;
        })}
        <line x1={MARGEM.esquerda} x2={largura - 24} y1={base} y2={base} className="adm-base"/>
      </svg>
      </div>
      {semDados && <div className="adm-grafico-vazio"><strong>Sem gastos no período</strong><span>Os custos aparecerão aqui conforme a IA for utilizada.</span></div>}
    </div>
    {atual && <div className="adm-grafico-leitura">
      <div className="adm-grafico-dia"><span>{rotuloDia(atual.dia)}</span><strong>{usd(atual.assistente + atual.agente)}</strong><small>{tokens(atual.tokensAssistente + atual.tokensAgente)} tokens no dia</small></div>
      {(['assistente', 'agente'] as const).map(o => <div key={o}>
        <span><i style={{ background: CORES[o] }}/>{ROTULOS[o]}</span>
        <strong>{usd(atual[o])}</strong>
        <small>{tokens(o === 'assistente' ? atual.tokensAssistente : atual.tokensAgente)} tokens</small>
      </div>)}
    </div>}
    <p className="adm-grafico-ajuda">Passe sobre as barras ou toque para explorar cada dia.</p>
    <details className="adm-detalhes">
      <summary>Ver como tabela</summary>
      <div className="ws-table-wrap"><table className="ws-table">
        <thead><tr><th>Dia</th><th>{ROTULOS.assistente}</th><th>{ROTULOS.agente}</th><th>Tokens</th></tr></thead>
        <tbody>{dias.map(d => <tr key={d.dia}><td>{rotuloDia(d.dia)}</td><td className="ws-money">{usd(d.assistente)}</td><td className="ws-money">{usd(d.agente)}</td><td>{tokens(d.tokensAssistente + d.tokensAgente)}</td></tr>)}</tbody>
      </table></div>
    </details>
  </div>;
}

/** Retângulo com cantos de 4px só no topo quando é o fim da pilha; a base
 * fica reta, ancorada no eixo. */
function barraArredondada(x: number, y: number, l: number, a: number, arredondar: boolean) {
  const r = arredondar ? Math.min(4, l / 2, a) : 0;
  return `M${x},${y + a}V${y + r}Q${x},${y} ${x + r},${y}H${x + l - r}Q${x + l},${y} ${x + l},${y + r}V${y + a}Z`;
}
