'use client';

import { useState } from 'react';
import { CORES, ROTULOS, tokens, usd } from './formato';

type Ponto = { dia: string; origem: string; tokens: number; custo: number };
type Dia = { dia: string; assistente: number; agente: number; tokensAssistente: number; tokensAgente: number };

const ALTURA = 180;
const MARGEM = { topo: 12, base: 24, esquerda: 56 };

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
  const largura = Math.max(dias.length * 22, 560);
  const areaX = largura - MARGEM.esquerda;
  const passo = areaX / dias.length;
  const barra = Math.max(Math.min(passo * 0.62, 26), 3);
  const y = (v: number) => MARGEM.topo + (ALTURA - MARGEM.topo - MARGEM.base) * (1 - v / maximo);
  const base = y(0);
  const marcasX = dias.length > 14 ? Math.ceil(dias.length / 8) : 1;
  const semDados = dias.every(d => d.assistente + d.agente === 0);
  const total = dias.reduce((n, d) => n + d.assistente + d.agente, 0);
  const atual = foco === null ? null : dias[foco];

  return <div className="adm-grafico">
    <div className="adm-legenda" aria-hidden="true">
      {(['assistente', 'agente'] as const).map(o => <span key={o}><i style={{ background: CORES[o] }}/>{ROTULOS[o]}</span>)}
    </div>
    <div className="adm-grafico-area" onMouseLeave={() => setFoco(null)}>
      <svg viewBox={`0 0 ${largura} ${ALTURA}`} role="img" aria-label={`Custo diário de IA no período: ${usd(total)} no total. A tabela abaixo traz os valores por dia.`}>
        {[0, 0.5, 1].map(f => <g key={f}>
          <line x1={MARGEM.esquerda} x2={largura} y1={y(maximo * f)} y2={y(maximo * f)} className="adm-grade"/>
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
            <rect x={MARGEM.esquerda + i * passo} y={0} width={passo} height={ALTURA} fill="transparent" onMouseEnter={() => setFoco(i)} onFocus={() => setFoco(i)} tabIndex={-1}/>
          </g>;
        })}
        <line x1={MARGEM.esquerda} x2={largura} y1={base} y2={base} className="adm-base"/>
      </svg>
      {semDados && <p className="adm-grafico-vazio">Nenhum consumo registrado no período.</p>}
      {atual && <div className="adm-tooltip" style={{ left: `${((MARGEM.esquerda + (foco! + 0.5) * passo) / largura) * 100}%` }}>
        <strong>{rotuloDia(atual.dia)}</strong>
        <span><i style={{ background: CORES.assistente }}/>{ROTULOS.assistente}<b>{usd(atual.assistente)}</b></span>
        <span><i style={{ background: CORES.agente }}/>{ROTULOS.agente}<b>{usd(atual.agente)}</b></span>
        <small>{tokens(atual.tokensAssistente + atual.tokensAgente)} tokens</small>
      </div>}
    </div>
    <details className="adm-detalhes">
      <summary>Ver como tabela</summary>
      <div className="ws-table-wrap"><table className="ws-table">
        <thead><tr><th>Dia</th><th>{ROTULOS.assistente}</th><th>{ROTULOS.agente}</th><th>Tokens</th></tr></thead>
        <tbody>{dias.filter(d => d.assistente + d.agente > 0).map(d => <tr key={d.dia}><td>{rotuloDia(d.dia)}</td><td className="ws-money">{usd(d.assistente)}</td><td className="ws-money">{usd(d.agente)}</td><td>{tokens(d.tokensAssistente + d.tokensAgente)}</td></tr>)}</tbody>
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
