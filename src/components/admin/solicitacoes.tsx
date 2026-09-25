'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { atualizarSolicitacao } from '@/lib/acoes/admin';
import { categoriasSolicitacao, statusSolicitacao } from '@/components/workspace/data';
import type { SolicitacaoAdmin } from '@/lib/admin';

type Filtro = 'abertas' | 'concluidas' | 'todas';
const emAberto = (s: SolicitacaoAdmin) => s.status === 'aberta' || s.status === 'em_andamento';
const filtros: { id: Filtro; rotulo: string; testa: (s: SolicitacaoAdmin) => boolean }[] = [
  { id: 'abertas', rotulo: 'Em aberto', testa: emAberto },
  { id: 'concluidas', rotulo: 'Finalizadas', testa: s => !emAberto(s) },
  { id: 'todas', rotulo: 'Todas', testa: () => true },
];
const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function FilaSolicitacoes({ solicitacoes }: { solicitacoes: SolicitacaoAdmin[] }) {
  const [filtro, setFiltro] = useState<Filtro>('abertas');
  const lista = solicitacoes.filter(filtros.find(f => f.id === filtro)!.testa);

  return <section className="ws-card adm-secao">
    <div className="ws-card-header">
      <div><h2>Fila de pedidos</h2><p>{solicitacoes.filter(emAberto).length} em aberto · urgentes e prazos mais próximos primeiro.</p></div>
      <div className="adm-filtros" role="group" aria-label="Filtrar solicitações">
        {filtros.map(f => <button key={f.id} type="button" className={filtro === f.id ? 'selected' : ''} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>{f.rotulo} <small>{solicitacoes.filter(f.testa).length}</small></button>)}
      </div>
    </div>
    {lista.length ? <div className="ws-sol-lista">{lista.map(s => <Item key={`${s.id}-${s.status}-${s.resposta}`} s={s}/>)}</div> : <p className="ws-hint">Nenhuma solicitação aqui.</p>}
  </section>;
}

function Item({ s }: { s: SolicitacaoAdmin }) {
  const [status, setStatus] = useState(s.status);
  const [resposta, setResposta] = useState(s.resposta);
  const [retorno, setRetorno] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendente, iniciar] = useTransition();
  const atrasada = emAberto(s) && new Date(s.prazo) < new Date();

  function salvar() {
    iniciar(async () => {
      const r = await atualizarSolicitacao(s.id, status, resposta);
      setRetorno(r.ok ? { ok: true, texto: 'Salvo. A loja já vê a atualização.' } : { ok: false, texto: r.erro });
    });
  }

  return <article className="ws-sol">
    <div className="ws-sol-topo">
      <span className={`ws-tag ${s.status === 'concluida' ? 'green' : ''}`}>{statusSolicitacao[s.status] ?? s.status}</span>
      <span className="ws-tag">{categoriasSolicitacao[s.categoria] ?? s.categoria}</span>
      {s.prioridade === 'urgente' && <span className="ws-tag ws-sol-alerta">Urgente</span>}
      {atrasada && <span className="ws-tag ws-sol-alerta">Prazo vencido</span>}
      <small><Link className="ws-text-link" href={`/admin/lojas/${s.loja_id}`}>{s.loja_nome}</Link> · {s.autor_email || 'autor removido'} · aberta em {dataHora(s.criado_em)}{emAberto(s) && ` · prazo ${dataHora(s.prazo)}`}</small>
    </div>
    <h3>{s.titulo}</h3>
    <p>{s.descricao}</p>
    <div className="adm-sol-acoes">
      <label>Status<select value={status} onChange={e => setStatus(e.target.value)}>
        {Object.entries(statusSolicitacao).map(([id, rotulo]) => <option key={id} value={id}>{rotulo}</option>)}
      </select></label>
      <label>Resposta para a loja<textarea rows={2} maxLength={4000} value={resposta} placeholder="O que foi feito ou o que falta da loja." onChange={e => setResposta(e.target.value)}/></label>
      <button type="button" className="ws-button secondary" disabled={pendente} onClick={salvar}>{pendente ? <Loader2 size={15} className="ws-girando"/> : <Check size={15}/>} Salvar</button>
    </div>
    {retorno && <p className={retorno.ok ? 'adm-ok' : 'ws-erro'} role={retorno.ok ? 'status' : 'alert'}>{retorno.texto}</p>}
  </article>;
}
