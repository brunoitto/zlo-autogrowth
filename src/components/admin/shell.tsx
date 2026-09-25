'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ArrowUpRight, Building2, ChevronRight, Cpu, Inbox, ClipboardList, KanbanSquare, LayoutDashboard, Megaphone, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { ThemeSelector } from '@/components/theme-selector';
import { Brand } from '@/components/ui';
import { sair } from '@/lib/acoes/auth';
import type { PapelAdmin } from '@/lib/admin';

const itens = [
  { href: '/admin', label: 'Visão geral', icon: LayoutDashboard },
  { href: '/admin/ads', label: 'Ads', icon: Megaphone },
  { href: '/admin/crm', label: 'CRM de vendas', icon: KanbanSquare },
  { href: '/admin/solicitacoes', label: 'Solicitações', icon: Inbox },
  { href: '/admin/clientes', label: 'Clientes', icon: Building2 },
  { href: '/admin/entrevista', label: 'Gasto da entrevista', icon: ClipboardList },
  { href: '/admin/modelos', label: 'Modelos e preços', icon: Cpu },
];

const PAPEIS: Record<PapelAdmin, { sigla: string; nome: string }> = {
  big_boss: { sigla: 'BB', nome: 'BIG BOSS' },
  admin: { sigla: 'AD', nome: 'Administrador' },
  subadmin: { sigla: 'SA', nome: 'Sub-admin' },
};

const ativo = (atual: string, href: string) =>
  href === '/admin' ? atual === '/admin' : atual.startsWith(href) || (href === '/admin/clientes' && atual.startsWith('/admin/lojas'));

export function AdminShell({ email, papel, children }: { email: string; papel: PapelAdmin; children: ReactNode }) {
  const atual = usePathname();
  const [menu, setMenu] = useState(false);
  const pagina = itens.find(i => ativo(atual, i.href))?.label ?? 'Admin';

  return <div className="ws-root">
    {menu && <button className="ws-backdrop" aria-label="Fechar navegação" onClick={() => setMenu(false)}/>}
    <aside className={`ws-sidebar ${menu ? 'is-open' : ''}`}>
      <Link href="/" className="ws-brand" aria-label="ZLO AutoGrowth, site"><Brand/></Link>
      <div className="ws-store"><span className="ws-store-icon"><ShieldCheck size={18}/></span><div><strong>Administração ZLO</strong><small>Acesso restrito</small></div></div>
      <nav aria-label="Navegação do admin">
        <div className="ws-nav-group"><p>ADMIN</p>
          {itens.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={ativo(atual, href) ? 'selected' : ''} aria-current={ativo(atual, href) ? 'page' : undefined} onClick={() => setMenu(false)}><Icon size={17}/><span>{label}</span></Link>)}
        </div>
      </nav>
      <div className="ws-sidebar-bottom">
        <Link className="ws-text-link adm-voltar" href="/dashboard">Abrir meu workspace <ArrowUpRight size={14}/></Link>
        <form action={sair} className="ws-profile"><span className="ws-avatar">{PAPEIS[papel].sigla}</span><span><strong>{PAPEIS[papel].nome}</strong><small>{email}</small></span><button className="ws-icon" aria-label="Sair"><LogOut size={16}/></button></form>
      </div>
    </aside>
    <div className="ws-workspace">
      <header className="ws-topbar"><div><button className="ws-mobile-toggle ws-icon" aria-label="Abrir navegação" onClick={() => setMenu(true)}><Menu size={20}/></button><span className="ws-breadcrumb">Admin <ChevronRight size={13}/> <b>{pagina}</b></span></div><div className="ws-top-actions"><ThemeSelector/><span className="ws-environment"><i/> Somente administradores</span></div></header>
      <main className="ws-content">{children}</main>
    </div>
  </div>;
}
