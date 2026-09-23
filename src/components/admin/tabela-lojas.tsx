'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Building2, Search } from 'lucide-react';
import type { LojaAdmin } from '@/lib/admin';
import { dataHora, usd } from './formato';

type Filtro = 'todas' | 'ativas' | 'suspensas' | 'pendentes' | 'atendendo';

const filtros: { id: Filtro; rotulo: string; testa: (l: LojaAdmin) => boolean }[] = [
  { id: 'todas', rotulo: 'Todas', testa: () => true },
  { id: 'ativas', rotulo: 'Ativas', testa: l => l.ativa },
  { id: 'suspensas', rotulo: 'Suspensas', testa: l => !l.ativa },
  { id: 'pendentes', rotulo: 'Agente não liberado', testa: l => !l.agente_liberado },
  { id: 'atendendo', rotulo: 'Agente ativo', testa: l => l.agente_ativo },
];

export function situacaoAgente(l: Pick<LojaAdmin, 'agente_liberado' | 'agente_ativo'>) {
  if (l.agente_ativo) return { rotulo: 'Ativo', classe: 'green' };
  if (l.agente_liberado) return { rotulo: 'Liberado', classe: 'blue' };
  return { rotulo: 'Não liberado', classe: '' };
}

/** `mensal` diz se o período exibido é o mês corrente. Só aí o gasto do agente
 * é comparável ao limite mensal. */
export function TabelaLojas({ lojas, limite, mensal }: { lojas: LojaAdmin[]; limite?: number; mensal: boolean }) {
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const termo = busca.trim().toLowerCase();
  const teste = filtros.find(f => f.id === filtro)!.testa;
  const lista = lojas
    .filter(l => teste(l) && (!termo || [l.nome, l.email, l.dono_email, l.whatsapp_numero].some(v => v?.toLowerCase().includes(termo))))
    .slice(0, limite ?? Infinity);

  return <>
    {!limite && <div className="ws-toolbar adm-toolbar">
      <label className="ws-search"><Search size={17}/><input placeholder="Buscar loja, e-mail ou WhatsApp…" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Buscar clientes"/></label>
      <div className="adm-filtros" role="group" aria-label="Filtrar clientes">
        {filtros.map(f => <button key={f.id} type="button" className={filtro === f.id ? 'selected' : ''} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>{f.rotulo} <small>{lojas.filter(f.testa).length}</small></button>)}
      </div>
    </div>}
    <div className="ws-table-wrap"><table className="ws-table">
      <thead><tr><th>Loja</th><th>Status</th><th>WhatsApp</th><th>Agente IA</th><th>Contatos</th><th>Assistente ZLO</th><th>Agente IA</th><th>Último acesso</th><th><span className="ws-sr">Abrir</span></th></tr></thead>
      <tbody>{lista.map(l => {
        const agente = situacaoAgente(l);
        const custo = l.custo_agente;
        const estourou = mensal && l.limite_mensal_usd !== null && custo > l.limite_mensal_usd;
        return <tr key={l.id}>
          <td><Link className="ws-person" href={`/admin/lojas/${l.id}`}><span className="ws-avatar">{l.nome.slice(0, 2).toUpperCase()}</span><span>{l.nome}<small>{l.dono_email || l.email || 'Sem e-mail'}</small></span></Link></td>
          <td><span className={`ws-tag ${l.ativa ? 'green' : 'red'}`}>{l.ativa ? 'Ativa' : 'Suspensa'}</span></td>
          <td><span className={`ws-tag ${l.whatsapp_status === 'conectado' ? 'green' : ''}`}>{l.whatsapp_status === 'conectado' ? 'Conectado' : l.whatsapp_status === 'aguardando_qr' ? 'Aguardando QR' : 'Desconectado'}</span></td>
          <td><span className={`ws-tag ${agente.classe}`}>{agente.rotulo}</span></td>
          <td>{l.contatos}</td>
          <td className="ws-money">{usd(l.custo_assistente)}</td>
          <td className={`ws-money ${estourou ? 'adm-alerta' : ''}`}>{usd(custo)}{mensal && l.limite_mensal_usd !== null && <small> / {usd(l.limite_mensal_usd)}</small>}</td>
          <td>{dataHora(l.ultimo_acesso)}</td>
          <td><Link className="ws-icon" href={`/admin/lojas/${l.id}`} aria-label={`Abrir ${l.nome}`}><ArrowUpRight size={16}/></Link></td>
        </tr>;
      })}</tbody>
    </table>
    {!lista.length && <div className="ws-empty"><Building2 size={26}/><h3>Nenhum cliente encontrado</h3><p>Ajuste a busca ou o filtro.</p></div>}
    </div>
  </>;
}
