'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Loader2 } from 'lucide-react';
import { Brand } from '@/components/ui';
import { navigation } from '@/components/workspace/data';
import { icons } from '@/components/workspace/workspace';
import './workspace.css';

/** O dashboard é uma página só, com a sidebar dentro dela, e carrega os dados
 * da loja a cada navegação. Sem este fallback o clique no menu fica parado
 * até a seção inteira chegar; com ele a troca é imediata. A sidebar é
 * redesenhada aqui para não sumir enquanto o conteúdo carrega. */
export default function CarregandoDashboard() {
  const atual = usePathname().replace(/^\/dashboard\/?/, '') || 'inicio';
  const item = navigation.flatMap(g => g.items).find(i => i.id === atual);

  return <div className="ws-root">
    <aside className="ws-sidebar">
      <Link href="/" className="ws-brand" aria-label="ZLO AutoGrowth, site"><Brand/></Link>
      <div className="ws-store"><span className="ws-store-icon ws-esqueleto"/><div><span className="ws-esqueleto linha"/><small>Workspace da loja</small></div></div>
      <nav aria-label="Navegação do dashboard">{navigation.map(group => <div className="ws-nav-group" key={group.label}><p>{group.label}</p>{group.items.map(i => { const Icon = icons[i.icon]; return <Link key={i.id} href={i.id === 'inicio' ? '/dashboard' : `/dashboard/${i.id}`} className={i.id === atual ? 'selected' : ''}><Icon size={17}/><span>{i.label}</span></Link>; })}</div>)}</nav>
    </aside>
    <div className="ws-workspace">
      <header className="ws-topbar"><div><span className="ws-breadcrumb">Workspace <ChevronRight size={13}/> <b>{item?.label ?? 'Carregando'}</b></span></div></header>
      <main className="ws-content ws-carregando" role="status" aria-live="polite">
        <div className="ws-esqueleto titulo"/>
        <div className="ws-esqueleto-grade">{[0, 1, 2, 3].map(i => <div className="ws-esqueleto cartao" key={i}/>)}</div>
        <div className="ws-esqueleto bloco"/>
        <span className="ws-carregando-texto"><Loader2 size={15} className="ws-girando"/> Carregando…</span>
      </main>
    </div>
  </div>;
}
