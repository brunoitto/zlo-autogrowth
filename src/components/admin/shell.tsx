'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ArrowUpRight, Bot, Building2, ChevronDown, ChevronRight, Cpu, LoaderCircle, MessageCircle, Inbox, ClipboardList, KanbanSquare, Landmark, LayoutDashboard, LineChart, Megaphone, LogOut, Menu, ShieldCheck, type LucideIcon } from 'lucide-react';
import { SidebarToggle, useMenuRecolhido } from '@/components/sidebar-toggle';
import { ThemeSelector } from '@/components/theme-selector';
import { Brand } from '@/components/ui';
import { sair } from '@/lib/acoes/auth';
import type { PapelAdmin } from '@/lib/admin';

type Item = { href: string; label: string; icon: LucideIcon };
type Submenu = { label: string; icon: LucideIcon; itens: Item[] };
type Grupo = { titulo: string; soBigBoss?: boolean; itens: (Item | Submenu)[] };

const grupos: Grupo[] = [
  { titulo: 'GERAL', itens: [{ href: '/admin', label: 'Visão geral', icon: LayoutDashboard }] },
  { titulo: 'MARKETING', itens: [{ href: '/admin/ads', label: 'Ads', icon: Megaphone }] },
  { titulo: 'CRM', itens: [
    { href: '/admin/crm', label: 'CRM de vendas', icon: KanbanSquare },
    { href: '/admin/clientes', label: 'Clientes', icon: Building2 },
  ] },
  { titulo: 'OPERAÇÃO', itens: [
    { href: '/admin/atendimento', label: 'Atendimento', icon: MessageCircle },
    { href: '/admin/solicitacoes', label: 'Solicitações', icon: Inbox },
    { label: 'IA', icon: Bot, itens: [
      { href: '/admin/gasto', label: 'Gasto diário', icon: LineChart },
      { href: '/admin/entrevista', label: 'Gasto da entrevista', icon: ClipboardList },
      { href: '/admin/modelos', label: 'Modelos e preços', icon: Cpu },
    ] },
  ] },
  { titulo: 'FINANCEIRO', soBigBoss: true, itens: [{ href: '/admin/financeiro', label: 'Financeiro', icon: Landmark }] },
];

/** Spinner no item clicado enquanto a rota não chega do servidor. */
function Pendente() {
  const { pending } = useLinkStatus();
  return pending ? <LoaderCircle size={14} className="ws-girando ws-pendente" aria-hidden/> : null;
}

const ehSubmenu = (i: Item | Submenu): i is Submenu => 'itens' in i;
const links = grupos.flatMap(g => g.itens.flatMap(i => ehSubmenu(i) ? i.itens : [i]));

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
  const { recolhido, alternar } = useMenuRecolhido();
  const pagina = links.find(i => ativo(atual, i.href))?.label ?? 'Admin';
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});
  const aberto = (s: Submenu) => abertos[s.label] ?? s.itens.some(i => ativo(atual, i.href));

  const link = ({ href, label, icon: Icon }: Item) => <Link key={href} href={href} title={label} aria-label={label} className={ativo(atual, href) ? 'selected' : ''} aria-current={ativo(atual, href) ? 'page' : undefined} onClick={() => setMenu(false)}><Icon size={17}/><span>{label}</span><Pendente/></Link>;

  return <div className={`ws-root ${recolhido ? 'ws-menu-recolhido' : ''}`}>
    {menu && <button className="ws-backdrop" aria-label="Fechar navegação" onClick={() => setMenu(false)}/>}
    <aside id="workspace-navigation" className={`ws-sidebar ${menu ? 'is-open' : ''}`}>
      <Link href="/" className="ws-brand" aria-label="ZLO AutoGrowth, site"><Brand/></Link><SidebarToggle recolhido={recolhido} onToggle={alternar}/>
      <div className="ws-store"><span className="ws-store-icon"><ShieldCheck size={18}/></span><div><strong>Administração ZLO</strong><small>Acesso restrito</small></div></div>
      <nav aria-label="Navegação do admin">
        {grupos.filter(g => !g.soBigBoss || papel === 'big_boss').map(g => <div className="ws-nav-group" key={g.titulo}><p>{g.titulo}</p>
          {g.itens.map(i => {
            if (!ehSubmenu(i)) return link(i);
            const Icon = i.icon, open = aberto(i);
            return <div className={`adm-submenu ${open ? 'is-open' : ''}`} key={i.label}>
              <button type="button" title={i.label} aria-label={i.label} aria-expanded={open} onClick={() => setAbertos(a => ({ ...a, [i.label]: !open }))}><Icon size={17}/><span>{i.label}</span><ChevronDown size={15} className="adm-submenu-seta"/></button>
              {open && <div className="adm-submenu-itens">{i.itens.map(link)}</div>}
            </div>;
          })}
        </div>)}
      </nav>
      <div className="ws-sidebar-bottom">
        <Link className="ws-text-link adm-voltar" href="/dashboard" title="Abrir meu workspace" aria-label="Abrir meu workspace"><span>Abrir meu workspace</span> <ArrowUpRight size={14}/></Link>
        <form action={sair} className="ws-profile"><span className="ws-avatar">{PAPEIS[papel].sigla}</span><span><strong>{PAPEIS[papel].nome}</strong><small>{email}</small></span><button className="ws-icon" aria-label="Sair"><LogOut size={16}/></button></form>
      </div>
    </aside>
    <div className="ws-workspace">
      <header className="ws-topbar"><div><button className="ws-mobile-toggle ws-icon" aria-label="Abrir navegação" onClick={() => setMenu(true)}><Menu size={20}/></button><span className="ws-breadcrumb">Admin <ChevronRight size={13}/> <b>{pagina}</b></span></div><div className="ws-top-actions"><ThemeSelector/><span className="ws-environment"><i/> Somente administradores</span></div></header>
      <main className="ws-content">{children}</main>
    </div>
  </div>;
}
