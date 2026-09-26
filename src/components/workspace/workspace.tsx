'use client';

import Link, { useLinkStatus } from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, BarChart3, Bell, Bot, CalendarDays, CarFront, Check, ChevronLeft, ChevronRight, CircleHelp, Database, GitBranch, Home, Inbox, Instagram, LayoutGrid, Loader2, Menu, MessageCircle, MoreHorizontal, Plug, Plus, Search, Send, Settings, Smartphone, ShieldCheck, Sparkles, Tag as TagIcon, Trash2, Users, UsersRound, X, Zap, type LucideIcon } from 'lucide-react';
import { SidebarToggle, useMenuRecolhido } from '@/components/sidebar-toggle';
import { ThemeSelector } from '@/components/theme-selector';
import { Brand } from '@/components/ui';
import { CampoNumero, lerNumero } from './campo-numero';
import { EntradaOportunidade } from './entrada-oportunidade';
import { AtivacaoAgente } from './ativacao-agente';
import { Memoria } from './memoria';
import { money, navigation, paraContato, paraMensagem, stages, type Contact, type Entry, type Message, type State } from './data';
import { sair } from '@/lib/acoes/auth';
import { atribuirResponsavelContato, definirIaConversa, moverContato, removerContato, removerRegistro, definirAgenteAtivo, salvarConfiguracoes, salvarContato, salvarRegistro, responderWhatsapp, perguntarAssistente, type Colecao, type Resultado } from '@/lib/acoes/workspace';
import { clienteNavegador } from '@/lib/supabase/client';
import { assinarMensagem } from '@/lib/assinatura-atendimento';
import { ResponsavelSelect } from './responsavel-select';
import { Atendimento } from './atendimento';
import { ConexaoWhatsapp } from './whatsapp';
import { Estoque, type DialogoVeiculo } from './estoque';
import { TabelaFipe } from './fipe';
import { AssistenteWhatsapp } from './assistente-whatsapp';
import { Solicitacoes } from './solicitacoes';

export const icons: Record<string, LucideIcon> = { home: Home, database: Database, sparkles: Sparkles, bot: Bot, message: MessageCircle, kanban: LayoutGrid, users: Users, calendar: CalendarDays, settings: Settings, send: Send, car: CarFront, tag: TagIcon, plug: Plug, team: UsersRound, chart: BarChart3, phone: Smartphone, inbox: Inbox };

/** Spinner no item clicado enquanto a seção não chega do servidor. */
function Pendente() {
  const { pending } = useLinkStatus();
  return pending ? <Loader2 size={14} className="ws-girando ws-pendente" aria-hidden/> : null;
}
const descriptions: Record<string, string> = { ads: 'Investimento e resultados das suas campanhas na Meta, em uma visão clara.', inicio: 'Sua operação conectada. Seu próximo passo, mais claro.', memoria: 'O conhecimento da sua loja, organizado em um só lugar.', assistente: 'Uma nova perspectiva para as decisões da sua operação.', 'assistente-whatsapp': 'Consulte e atualize a sua loja conversando pelo WhatsApp.', agentes: 'Ative ou desative o atendimento por IA no WhatsApp.', atendimento: 'Cada conversa é o começo de uma nova oportunidade.', pipeline: 'Do primeiro contato à chave na mão.', contatos: 'Relacionamentos que movimentam a sua loja.', estoque: 'Os veículos da sua loja, do pátio à venda.', fipe: 'O preço de referência de qualquer veículo, com o histórico do mercado.', agenda: 'Visitas, retornos e compromissos da equipe comercial.', configuracoes: 'Deixe o workspace com a identidade da sua operação.', planejador: 'Transforme boas ideias em conteúdo para a sua loja.', calendario: 'Uma visão do que sua marca tem para contar.', conexoes: 'Conecte os canais que fazem seu negócio acontecer.', equipes: 'As pessoas por trás de cada resultado.', plano: 'Acompanhe os recursos disponíveis no seu workspace.', solicitacoes: 'Peça ajustes à equipe ZLO e acompanhe cada pedido.' };
const colecoes: Record<string, Colecao> = { memories: 'memoria', events: 'evento', posts: 'post', team: 'equipe' };
const rotuloConexao: Record<string, string> = { desconectado: 'Não conectado', aguardando_qr: 'Aguardando leitura', conectado: 'Conectado' };
function Action({ children, onClick, secondary = false, type = 'button' }: { children: ReactNode; onClick?: () => void; secondary?: boolean; type?: 'button' | 'submit' }) { return <button type={type} className={`ws-button ${secondary ? 'secondary' : ''}`} onClick={onClick}>{children}</button>; }
function Tag({ children, green = false }: { children: ReactNode; green?: boolean }) { return <span className={`ws-tag ${green ? 'green' : ''}`}>{children}</span>; }
function Empty({ title, text }: { title: string; text: string }) { return <div className="ws-empty"><LayoutGrid size={26}/><h3>{title}</h3><p>{text}</p></div>; }
function initials(name: string) { return name.split(' ').slice(0, 2).map(n => n[0]).join(''); }
function localDate(date: string) { return date ? new Date(date.includes('T') ? date : `${date}T12:00:00`).toLocaleString('pt-BR', { day: '2-digit', month: 'short', ...(date.includes('T') ? { hour: '2-digit', minute: '2-digit' } as const : {}) }) : ''; }

// Cada item do menu é uma rota própria e o Next remonta o Workspace a cada
// clique; guardar a rolagem fora do componente evita que o menu volte ao topo.
let rolagemMenu = 0;

export function Workspace({ section, estadoInicial, adsContent }: { section: string; estadoInicial: State; adsContent?: ReactNode }) {
  const [data, setData] = useState<State>(estadoInicial);
  const [servidor, setServidor] = useState(estadoInicial);
  const [salvando, iniciarTransicao] = useTransition();
  // Padrão do React para ajustar estado quando uma prop muda: comparar durante
  // o render, não em efeito. Toda revalidação traz o State novo do banco.
  // Mensagens ficam num estado à parte: chegam pelo Realtime a qualquer
  // momento, e o save() otimista das outras telas sobrescreveria `data` com
  // uma cópia de antes delas.
  const [mensagens, setMensagens] = useState<Record<string, Message[]>>(estadoInicial.messages);
  if (servidor !== estadoInicial) { setServidor(estadoInicial); setData(estadoInicial); setMensagens(estadoInicial.messages); }
  const [toast, setToast] = useState('');
  const [menu, setMenu] = useState(false);
  const { recolhido, alternar } = useMenuRecolhido();
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<string | null>(null);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [assistantMessages, setAssistantMessages] = useState<{ role: string; content: string }[]>([]);
  const [assistantPending, setAssistantPending] = useState(false);
  const [dialogoVeiculo, setDialogoVeiculo] = useState<DialogoVeiculo>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => { if (menuRef.current) menuRef.current.scrollTop = rolagemMenu; }, []);
  const current = navigation.flatMap(g => g.items).find(i => i.id === section)!;
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 5000); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { if (modal) dialogRef.current?.showModal(); else dialogRef.current?.close(); }, [modal]);
  // Espelho do WhatsApp: o webhook grava no banco e o Realtime entrega aqui.
  // O RLS vale para o Realtime também — o filtro por loja só poupa tráfego.
  const lojaId = estadoInicial.lojaId;
  useEffect(() => {
    if (!lojaId) return;
    const supabase = clienteNavegador();
    const canal = supabase.channel(`atendimento-${lojaId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensagens', filter: `loja_id=eq.${lojaId}` }, ({ new: linha }) => {
        const m = paraMensagem(linha as Parameters<typeof paraMensagem>[0]);
        setMensagens(prev => {
          const lista = prev[m.contactId] ?? [];
          if (lista.some(x => x.id === m.id)) return prev;
          // Resposta enviada daqui: troca a versão otimista pela gravada.
          const otimista = m.author === 'loja' ? lista.findIndex(x => x.id.startsWith('tmp-') && x.content === m.content) : -1;
          const nova = otimista >= 0 ? lista.map((x, i) => (i === otimista ? { ...m, status: x.status === 'enviando' ? 'enviando' : m.status } : x)) : [...lista, m];
          return { ...prev, [m.contactId]: nova };
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'mensagens', filter: `loja_id=eq.${lojaId}` }, ({ new: linha }) => {
        const m = paraMensagem(linha as Parameters<typeof paraMensagem>[0]);
        setMensagens(prev => prev[m.contactId] ? { ...prev, [m.contactId]: prev[m.contactId].map(x => (x.id === m.id ? { ...x, status: m.status } : x)) } : prev);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'mensagens', filter: `loja_id=eq.${lojaId}` }, ({ old }) => {
        const id = (old as { id?: string }).id;
        if (id) setMensagens(prev => Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, v.filter(x => x.id !== id)])));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contatos', filter: `loja_id=eq.${lojaId}` }, ({ eventType, new: linha }) => {
        if (eventType === 'DELETE') return;
        const c = paraContato(linha as Parameters<typeof paraContato>[0]);
        setData(prev => ({ ...prev, contacts: prev.contacts.some(x => x.id === c.id) ? prev.contacts.map(x => (x.id === c.id ? c : x)) : [...prev.contacts, c] }));
      })
      .subscribe();
    return () => { supabase.removeChannel(canal); };
  }, [lojaId]);

  /** Envio otimista: a bolha aparece na hora como "Enviando…" e vira a linha
   * do banco quando a action volta (ou quando o Realtime chega antes). */
  async function responder(contatoId: string, texto: string) {
    const contato = data.contacts.find(c => c.id === contatoId);
    if (!contato?.owner || !data.team.some(p => p.title === contato.owner)) throw new Error('Selecione um responsável da equipe antes de enviar.');
    const assinada = assinarMensagem(contato.owner, texto);
    const tmp: Message = { id: `tmp-${crypto.randomUUID()}`, contactId: contatoId, author: 'loja', content: assinada, type: 'texto', status: 'enviando', at: new Date().toISOString() };
    setMensagens(prev => ({ ...prev, [contatoId]: [...(prev[contatoId] ?? []), tmp] }));
    setData(prev => ({ ...prev, contacts: prev.contacts.map(c => (c.id === contatoId && !c.iaPaused ? { ...c, iaPaused: true, iaPausedAt: new Date().toISOString(), iaPausedBy: prev.settings.email } : c)) }));
    try {
      const r = await responderWhatsapp(contatoId, texto);
      // O Realtime pode já ter trocado a bolha otimista pela linha gravada
      // (mesmo id do banco, ainda "Enviando…"); aqui as duas viram a final.
      setMensagens(prev => ({
        ...prev,
        [contatoId]: (prev[contatoId] ?? []).map(x => x.id === tmp.id || (r.ok && x.id === r.id)
          ? { ...x, id: r.ok ? r.id : x.id, content: r.ok ? r.conteudo : x.content, status: r.ok ? 'processada' : 'falhou' }
          : x),
      }));
      if (!r.ok) throw new Error(r.erro);
    } catch (erro) {
      setMensagens(prev => ({ ...prev, [contatoId]: (prev[contatoId] ?? []).map(m => m.id === tmp.id ? { ...m, status: 'falhou' } : m) }));
      throw erro;
    }
  }
  function alternarIa(contatoId: string, pausada: boolean) {
    const contato = data.contacts.find(c => c.id === contatoId);
    if (!contato) return;
    save({ ...data, contacts: data.contacts.map(c => (c.id === contatoId ? { ...c, iaPaused: pausada, iaPausedAt: pausada ? new Date().toISOString() : null, iaPausedBy: pausada ? data.settings.email : null } : c)) }, pausada ? 'IA pausada nesta conversa. Ela não responde este cliente até você devolver.' : 'Conversa devolvida para a IA.', () => definirIaConversa(contatoId, pausada));
  }
  /** Aplica a mudança na tela imediatamente e grava no banco em seguida.
   * Se a gravação falhar, o estado anterior volta e o erro aparece — a tela
   * nunca mostra como salvo algo que o banco recusou. */
  function save(next: State, message: string | undefined, acao: () => Promise<Resultado>) {
    const anterior = data;
    setData(next);
    iniciarTransicao(async () => {
      const resultado = await acao();
      if (resultado.ok) { if (message) setToast(message); }
      else { setData(anterior); setToast(resultado.erro); }
    });
  }
  function open(kind: string, contact?: Contact) { setEditing(contact || null); setModal(kind); }
  function move(id: string, stage: string) { save({ ...data, contacts: data.contacts.map(c => c.id === id ? { ...c, stage } : c) }, `Oportunidade movida para ${stage.toLowerCase()}.`, () => moverContato(id, stage)); }
  function submitEntry(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const fields = new FormData(e.currentTarget); const get = (key: string) => String(fields.get(key) || '').trim();
    if (modal === 'contact') {
      const contact: Contact = { id: editing?.id || crypto.randomUUID(), name: get('title'), phone: get('phone'), vehicle: get('vehicle'), value: lerNumero(get('value')), hasTradeIn: get('hasTradeIn') === '' ? null : get('hasTradeIn') === 'sim', tradeInVehicle: get('hasTradeIn') === 'sim' ? get('tradeInVehicle') : '', downPayment: get('downPayment') === '' ? null : lerNumero(get('downPayment')), stage: get('stage'), source: get('source'), owner: get('owner'), notes: get('content'), iaPaused: editing?.iaPaused ?? false };
      if (!contact.name || !Number.isFinite(contact.value) || contact.value < 0) return;
      save({ ...data, contacts: editing?.id ? data.contacts.map(c => c.id === editing.id ? contact : c) : [...data.contacts, contact] }, 'Contato e oportunidade salvos.', () => salvarContato(contact));
    } else {
      const key = modal as 'memories' | 'events' | 'posts' | 'team';
      if (!['memories', 'events', 'posts', 'team'].includes(key) || !get('title')) return;
      const entry: Entry = { id: crypto.randomUUID(), title: get('title'), content: get('content'), date: get('date'), type: get('type') };
      save({ ...data, [key]: [...data[key], entry] }, key === 'team' ? 'Membro cadastrado. Nenhum convite de acesso foi enviado.' : 'Registro salvo.', () => salvarRegistro(colecoes[key], entry));
    }
    setModal(null);
  }
  const contacts = data.contacts.filter(c => `${c.name} ${c.vehicle} ${c.phone} ${c.owner}`.toLowerCase().includes(query.toLowerCase()));
  const won = data.contacts.filter(c => c.stage === stages[5]);
  const active = data.contacts.filter(c => ![stages[5], stages[6]].includes(c.stage));
  const total = data.contacts.length;
  const modalLabels: Record<string, string> = { contact: editing ? 'Editar oportunidade' : 'Nova oportunidade', memories: 'Adicionar conhecimento', events: 'Novo compromisso', posts: 'Novo conteúdo', team: 'Adicionar membro' };
  async function assistantReply(question: string) {
    if (!question.trim() || assistantPending) return;
    const historico = [...assistantMessages.filter(m => m.role !== 'erro'), { role: 'user', content: question }];
    setAssistantMessages(prev => [...prev, { role: 'user', content: question }]);
    setAssistantPending(true);
    const r = await perguntarAssistente(historico).catch(() => ({ ok: false as const, erro: 'Não consegui responder agora. Tente de novo em instantes.' }));
    setAssistantPending(false);
    setAssistantMessages(prev => [...prev, r.ok ? { role: 'assistant', content: r.texto } : { role: 'erro', content: r.erro }]);
  }
  return <div className={`ws-root ${recolhido ? 'ws-menu-recolhido' : ''}`}>
    {menu && <button className="ws-backdrop" aria-label="Fechar navegação" onClick={() => setMenu(false)}/>}
    <aside id="workspace-navigation" className={`ws-sidebar ${menu ? 'is-open' : ''}`}><Link href="/" className="ws-brand" aria-label="ZLO AutoGrowth, site"><Brand/></Link><SidebarToggle recolhido={recolhido} onToggle={alternar}/><div className="ws-store"><span className="ws-store-icon"><CarFront size={18}/></span><div><strong>{data.settings.store}</strong><small>Workspace da loja</small></div><ChevronRight size={14}/></div><nav aria-label="Navegação do dashboard" ref={menuRef} onScroll={e => { rolagemMenu = e.currentTarget.scrollTop; }}>{navigation.map(group => <div className="ws-nav-group" key={group.label}><p>{group.label}</p>{group.items.map(item => { const Icon = icons[item.icon]; return <Link key={item.id} title={item.label} aria-label={item.label} href={item.id === 'inicio' ? '/dashboard' : `/dashboard/${item.id}`} className={section === item.id ? 'selected' : ''} aria-current={section === item.id ? 'page' : undefined} onClick={() => setMenu(false)}><Icon size={17}/><span>{item.label}</span><Pendente/>{item.id === 'agentes' && <small className="ws-new">NOVO</small>}{item.id === 'atendimento' && <small className="ws-count">{active.length}</small>}</Link>; })}</div>)}</nav><div className="ws-sidebar-bottom">{data.evolution.status !== 'conectado' && <div className="ws-help"><Zap size={17}/><strong>Sua próxima venda começa aqui.</strong><Link href="/dashboard/conexoes">Configure sua operação <ArrowUpRight size={14}/></Link></div>}<Link className="ws-profile" title="Configurações" aria-label="Configurações" href="/dashboard/configuracoes"><span className="ws-avatar">ZL</span><span><strong>Administrador</strong><small>ZLO AutoGrowth</small></span><Settings size={16}/></Link></div></aside>
    <div className="ws-workspace"><header className="ws-topbar"><div><button className="ws-mobile-toggle ws-icon" aria-label="Abrir navegação" onClick={() => setMenu(true)}><Menu size={20}/></button><span className="ws-breadcrumb">Workspace <ChevronRight size={13}/> <b>{current.label}</b></span></div><div className="ws-top-actions"><ThemeSelector/><span className="ws-environment"><i/> Conectado ao banco</span><button className="ws-icon" aria-label="Ajuda sobre o workspace" onClick={() => setToast('Os dados ficam no banco da sua loja. Conexões, IA e envios externos ainda precisam de um backend.')}><CircleHelp size={18}/></button><button className="ws-icon" aria-label="Notificações" onClick={() => setToast('Você está em dia. Não há novas notificações.')}><Bell size={18}/></button><span className="ws-avatar small">ZL</span></div></header>
      <main className="ws-content" id="workspace-content"><div className="ws-page-heading"><div><p className="ws-overline">{section === 'inicio' ? 'Visão geral' : 'Workspace'}</p><h1>{section === 'inicio' ? <>Tudo pronto para <span>crescer.</span></> : current.label}</h1><p>{descriptions[section]}</p></div><div className="ws-heading-actions">{section === 'inicio' ? <Link className="ws-button secondary" href="/dashboard/agenda"><CalendarDays size={15}/> Minha agenda</Link> : ['pipeline', 'contatos'].includes(section) ? <Action onClick={() => open('contact')}><Plus size={16}/> Nova oportunidade</Action> : section === 'estoque' ? <Action onClick={() => setDialogoVeiculo('novo')}><Plus size={16}/> Novo veículo</Action> : section === 'memoria' ? <Tag green={data.interview.status === 'gerada'}>{data.knowledge.length} arquivos</Tag> : ['agenda', 'calendario'].includes(section) ? <Action onClick={() => open(section === 'agenda' ? 'events' : 'posts')}><Plus size={16}/> {section === 'agenda' ? 'Novo compromisso' : 'Novo conteúdo'}</Action> : section === 'planejador' ? <Action onClick={() => open('posts')}><Plus size={16}/> Criar conteúdo</Action> : section === 'equipes' ? <Action onClick={() => open('team')}><Plus size={16}/> Adicionar membro</Action> : section === 'fipe' ? <Tag>Atualizada todo mês</Tag> : section === 'solicitacoes' ? <Tag>Resposta em até 48h</Tag> : ['atendimento', 'assistente-whatsapp'].includes(section) ? <Tag green={data.evolution.status === 'conectado'}>{data.evolution.status === 'conectado' ? 'WhatsApp conectado' : 'WhatsApp desconectado'}</Tag> : <Tag>Workspace local</Tag>}</div></div>
            {section === 'inicio' && <>
        <div className="ws-intelligence-banner"><div className="ws-orbit"><Sparkles size={25}/></div><div><span className="ws-overline">Inteligência que move a sua operação</span><h2>Menos tarefas repetitivas. Mais conversas que vendem.</h2><p>Prepare seu agente de IA e dê o primeiro passo para conectar seu atendimento.</p></div><Link href="/dashboard/agentes" className="ws-button">Configurar meu agente <ArrowUpRight size={16}/></Link></div>
        <div className="ws-section-line"><h2>O pulso da sua operação</h2><Tag>Dados da sua loja</Tag></div>
        <div className="ws-stats">{[{ label: 'Contatos na base', value: total.toString().padStart(2, '0'), detail: 'Relacionamentos em um só lugar', icon: Users }, { label: 'Oportunidades abertas', value: active.length.toString().padStart(2, '0'), detail: 'Acompanhe os próximos passos', icon: GitBranch }, { label: 'Vendas registradas', value: won.length.toString().padStart(2, '0'), detail: `${total ? Math.round(won.length / total * 100) : 0}% de conversão da base`, icon: CarFront }, { label: 'Valor em vendas', value: money(won.reduce((sum, c) => sum + c.value, 0)), detail: 'Soma das oportunidades ganhas', icon: BarChart3 }].map(({ label, value, detail, icon: Icon }) => <article className="ws-stat" key={label}><div><span>{label}</span><Icon size={17}/></div><strong>{value}</strong><p><span className="ws-mini-dot"/>{detail}</p></article>)}</div>
        <div className="ws-overview-grid"><section className="ws-card"><div className="ws-card-header"><div><h2>Seu funil de vendas</h2><p>Uma visão de cada etapa da jornada.</p></div><Link href="/dashboard/pipeline" className="ws-text-link">Ver pipeline <ArrowUpRight size={14}/></Link></div><div className="ws-funnel">{stages.slice(0, 6).map((stage, i) => { const count = data.contacts.filter(c => c.stage === stage).length; return <div key={stage}><span className="ws-funnel-label"><i style={{ background: ['#ff603a', '#ee8751', '#e7ac66', '#cab17d', '#9db08c', '#70bfa2'][i] }}/>{stage}</span><div className="ws-funnel-track"><div style={{ width: `${total ? Math.max(count / total * 100, count ? 5 : 0) : 0}%`, background: ['#fa5831', '#d97643', '#b9854c', '#948061', '#77876a', '#5f9f86'][i] }}/></div><b>{count.toString().padStart(2, '0')}</b><small>{money(data.contacts.filter(c => c.stage === stage).reduce((n, c) => n + c.value, 0))}</small></div>; })}</div><div className="ws-card-footer"><ShieldCheck size={14}/> Os números acompanham as alterações do seu CRM.</div></section>
        <section className="ws-card ws-next"><div className="ws-card-header"><div><h2>Prepare sua operação</h2><p>Pequenos passos. Novas possibilidades.</p></div><span className="ws-step-number">01—03</span></div>{[{ title: 'Conecte seu WhatsApp', text: 'Conecte o WhatsApp da sua loja.', link: 'conexoes', icon: Plug }, { title: 'Dê contexto à sua IA', text: 'Adicione o conhecimento da sua loja.', link: 'memoria', icon: Database }, { title: 'Crie seu primeiro agente', text: 'Defina o jeito de atender seus clientes.', link: 'agentes', icon: Bot }].map(({ title, text, link, icon: Icon }, i) => <Link key={link} href={`/dashboard/${link}`} className="ws-setup-step"><span><Icon size={19}/></span><div><small>PASSO 0{i + 1}</small><h3>{title}</h3><p>{text}</p></div><ChevronRight size={16}/></Link>)}</section></div>
        <section className="ws-card"><div className="ws-card-header"><div><h2>Oportunidades no radar</h2><p>Continue de onde a conversa parou.</p></div><Link className="ws-text-link" href="/dashboard/contatos">Todos os contatos <ArrowUpRight size={14}/></Link></div>{contactTable(active.slice(0, 4))}</section>
        <div className="ws-bottom-note"><span><Activity size={13}/> Seu crescimento, em um só lugar.</span><span>ZLO AutoGrowth</span></div>
      </>}
      {['contatos', 'pipeline'].includes(section) && <><div className="ws-toolbar"><label className="ws-search"><Search size={17}/><input placeholder="Buscar nome, veículo ou responsável…" value={query} onChange={e => setQuery(e.target.value)} aria-label="Buscar oportunidades"/></label><span>{contacts.length} oportunidades · {money(contacts.reduce((n, c) => n + c.value, 0))}</span></div>{section === 'contatos' ? <section className="ws-card">{contactTable(contacts)}</section> : <><p className="ws-hint">Arraste os cartões entre etapas ou use o seletor em cada oportunidade.</p><div className="ws-board">{stages.map((stage, i) => <section key={stage} className="ws-column" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (data.contacts.some(c => c.id === id)) move(id, stage); }}><div className="ws-column-heading"><i style={{ background: ['#c9c9c9', '#e99051', '#d3b45e', '#7da1dc', '#b88be3', '#69b397', '#c77373'][i] }}/><h2>{stage}</h2><span>{contacts.filter(c => c.stage === stage).length}</span></div><p className="ws-column-value">{money(contacts.filter(c => c.stage === stage).reduce((n, c) => n + c.value, 0))}</p>{contacts.filter(c => c.stage === stage).map(c => <article className="ws-lead" key={c.id} draggable onDragStart={e => e.dataTransfer.setData('text/plain', c.id)}><div><span className="ws-avatar">{initials(c.name)}</span><button className="ws-icon" aria-label={`Editar ${c.name}`} onClick={() => open('contact', c)}><MoreHorizontal size={18}/></button></div><button className="ws-lead-name" onClick={() => open('contact', c)}>{c.name}</button><p><CarFront size={13}/>{c.vehicle || 'Veículo não informado'}</p><strong>{money(c.value)}</strong><Tag>{c.source}</Tag><div className="ws-lead-bottom"><span>{c.owner || 'Sem responsável'}</span><select aria-label={`Etapa de ${c.name}`} value={c.stage} onChange={e => move(c.id, e.target.value)}>{stages.map(s => <option key={s}>{s}</option>)}</select></div></article>)}<button className="ws-add-card" onClick={() => { setEditing({ id: '', name: '', phone: '', vehicle: '', value: 0, stage, source: 'WhatsApp', owner: '', notes: '', iaPaused: false }); setModal('contact'); }}><Plus size={14}/> Adicionar oportunidade</button></section>)}</div></>}</>}
      {section === 'memoria' && <Memoria key={`${data.knowledge.length}-${data.interview.status === 'gerada'}`} arquivos={data.knowledge} entrevista={data.interview} podeEditar={data.role === 'dono' || data.role === 'gestor'}/>}
      {section === 'ads' && adsContent}
      {section === 'agentes' && <section className="ws-card ws-form">
        <div className="ws-form-heading"><span className="ws-tile-icon"><Bot size={24}/></span><div><h2>Agente de atendimento</h2><p>Controle o atendimento automático da sua loja.</p></div><Tag green={data.agent.enabled && data.agent.released}>{!data.agent.released ? 'Aguardando liberação' : data.agent.enabled ? 'Ativo' : 'Desativado'}</Tag></div>
        <div className="ws-info"><ShieldCheck size={18}/><p>O agente é configurado exclusivamente pela equipe ZLO. Aqui você pode ativar ou desativar o atendimento por IA.</p></div>
        {!data.agent.released && <p className="ws-hint">A equipe ZLO precisa liberar o agente antes da ativação.</p>}
        {data.evolution.status !== 'conectado' && <p className="ws-hint">Para atender os clientes, o agente também precisa do WhatsApp conectado.</p>}
        {!['dono', 'gestor'].includes(data.role) && <p className="ws-hint">Somente o dono ou gestor da loja pode ativar ou desativar o agente.</p>}
        <AtivacaoAgente ativo={data.agent.enabled} alteradoEm={data.agent.activationChangedAt} salvando={salvando}
          desabilitado={(!data.agent.released && !data.agent.enabled) || !['dono', 'gestor'].includes(data.role)} alternar={() => {
            const ativo = !data.agent.enabled;
            save({ ...data, agent: { ...data.agent, enabled: ativo, activationChangedAt: new Date().toISOString() } }, ativo ? 'Agente ativado.' : 'Agente desativado.', () => definirAgenteAtivo(ativo));
          }}/>

      </section>}
      {section === 'assistente' && <section className="ws-card ws-assistant"><div className="ws-assistant-intro"><span className="ws-large-symbol"><Sparkles size={32}/></span><Tag>IA · consulta seus dados</Tag><h2>Uma boa decisão começa<br/>com uma boa pergunta.</h2><p>Pergunte sobre estoque, clientes e vendas da sua loja.</p></div><div className="ws-suggestions">{['Como está minha operação?', 'Quais oportunidades priorizar?', 'Uma ideia de conteúdo para minha loja'].map(q => <button key={q} disabled={assistantPending} onClick={() => assistantReply(q)}>{q}<ArrowUpRight size={16}/></button>)}</div><div className="ws-assistant-messages" aria-live="polite">{assistantMessages.map((m, i) => <div className={`ws-assistant-message ${m.role}`} key={i}><span className="ws-avatar">{m.role === 'user' ? 'ZL' : <Sparkles size={16}/>}</span><p className={m.role === 'erro' ? 'ws-erro' : undefined}>{m.content}</p></div>)}{assistantPending && <div className="ws-assistant-message assistant"><span className="ws-avatar"><Sparkles size={16}/></span><p><Loader2 size={15} className="ws-girando"/> Analisando seus dados…</p></div>}</div><form className="ws-compose" onSubmit={e => { e.preventDefault(); const form = e.currentTarget; assistantReply(String(new FormData(form).get('question'))); form.reset(); }}><input name="question" required placeholder="Pergunte sobre a sua operação…" aria-label="Sua pergunta"/><button className="ws-button" type="submit" aria-label="Enviar pergunta" disabled={assistantPending}><ArrowRight size={18}/></button></form><p className="ws-hint">A assistente só consulta dados; para cadastrar ou alterar, use as telas do painel. Confira números importantes antes de decidir.</p></section>}
      {section === 'atendimento' && <Atendimento responsaveis={data.team.map(p => p.title)} equipeHref="/dashboard/equipes" onAssign={async (id, nome) => {
        const resultado = await atribuirResponsavelContato(id, nome);
        if (!resultado.ok) throw new Error(resultado.erro);
        setData(prev => ({ ...prev, contacts: prev.contacts.map(c => c.id === id ? { ...c, owner: nome } : c) }));
      }} contacts={data.contacts} messages={mensagens} connected={data.evolution.status === 'conectado'} agentEnabled={data.agent.enabled && data.agent.released} onEdit={c => open('contact', c)} onSend={responder} onToggleIa={alternarIa} usuario={data.settings.email}/>}
      {['agenda', 'calendario'].includes(section) && <section className="ws-card ws-calendar"><div className="ws-card-header"><div><h2>{month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h2><p>{section === 'agenda' ? 'Compromissos comerciais' : 'Conteúdos planejados · sem publicação automática'}</p></div><div className="ws-calendar-controls"><button className="ws-icon" aria-label="Mês anterior" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={18}/></button><Action secondary onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Hoje</Action><button className="ws-icon" aria-label="Próximo mês" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={18}/></button></div></div><div className="ws-calendar-scroll"><div className="ws-calendar-grid">{['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'].map(day => <div className="ws-day-name" key={day}>{day}</div>)}{Array.from({ length: Math.ceil((month.getDay() + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7 }, (_, i) => { const day = i - month.getDay() + 1; const date = new Date(month.getFullYear(), month.getMonth(), day); const inMonth = date.getMonth() === month.getMonth(); const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; return <div className={`ws-day ${inMonth ? '' : 'other'} ${date.toDateString() === new Date().toDateString() ? 'today' : ''}`} key={i}><span>{date.getDate()}</span>{data[section === 'agenda' ? 'events' : 'posts'].filter(entry => entry.date.startsWith(dateKey)).map(entry => <button className="ws-calendar-event" key={entry.id} onClick={() => setToast(`${entry.title} · ${localDate(entry.date)} · ${entry.content || entry.type}`)}>{entry.title}</button>)}</div>; })}</div></div><div className="ws-agenda-list"><h3>{section === 'agenda' ? 'Compromissos cadastrados' : 'Conteúdos cadastrados'}</h3>{data[section === 'agenda' ? 'events' : 'posts'].length === 0 ? <p>Nenhum registro ainda. Use o botão acima para começar.</p> : [...data[section === 'agenda' ? 'events' : 'posts']].sort((a, b) => a.date.localeCompare(b.date)).map(entry => <div key={entry.id}><CalendarDays size={16}/><strong>{entry.title}</strong><span>{localDate(entry.date)}</span><Tag>{entry.type}</Tag><button className="ws-icon" aria-label={`Excluir ${entry.title}`} onClick={() => { if (confirm(`Excluir “${entry.title}”?`)) { const key = section === 'agenda' ? 'events' : 'posts'; save({ ...data, [key]: data[key].filter(x => x.id !== entry.id) }, 'Registro excluído.', () => removerRegistro(entry.id)); } }}><Trash2 size={15}/></button></div>)}</div></section>}
      {section === 'planejador' && <><div className="ws-info"><Instagram size={18}/><p>Organize o conteúdo antes de publicar. Agendamento e publicação nas redes dependem da integração com a Meta.</p></div><div className="ws-post-board">{['Ideia', 'Em produção', 'Pronto'].map(status => <section className="ws-column" key={status}><div className="ws-column-heading"><i/><h2>{status}</h2><span>{data.posts.filter(p => p.type === status).length}</span></div>{data.posts.filter(p => p.type === status).map(post => <article className="ws-card ws-post" key={post.id}><Instagram size={22}/><h3>{post.title}</h3><p>{post.content}</p><small><CalendarDays size={13}/>{localDate(post.date) || 'Sem data'}</small><select aria-label={`Status de ${post.title}`} value={post.type} onChange={e => { const atualizado = { ...post, type: e.target.value }; save({ ...data, posts: data.posts.map(p => p.id === post.id ? atualizado : p) }, undefined, () => salvarRegistro('post', atualizado)); }}>{['Ideia', 'Em produção', 'Pronto'].map(s => <option key={s}>{s}</option>)}</select><button className="ws-text-link" onClick={() => { if (confirm(`Excluir “${post.title}”?`)) save({ ...data, posts: data.posts.filter(p => p.id !== post.id) }, 'Conteúdo excluído.', () => removerRegistro(post.id)); }}>Excluir conteúdo</button></article>)}<button className="ws-add-card" onClick={() => open('posts')}><Plus size={14}/> Criar conteúdo</button></section>)}</div></>}
      {section === 'conexoes' && <><div className="ws-info"><Plug size={18}/><p>Conecte o WhatsApp da sua loja pelo QR Code. Os anúncios na Meta são vinculados pela equipe ZLO e aparecem em Ads. A conexão com o Instagram ainda não está disponível.</p></div><div className="ws-integrations">{[{ name: 'WhatsApp', subtitle: 'Conexão por QR Code', icon: MessageCircle, text: 'Pareie o celular da loja e centralize as conversas no painel.', kind: 'evolution' }, { name: 'Instagram', subtitle: 'Meta · conta profissional', icon: Instagram, text: 'Prepare a integração de mensagens e conteúdo do perfil da sua loja.', kind: 'instagram' }, { name: 'Meta Ads', subtitle: 'Meta · conta de anúncios', icon: BarChart3, text: 'Relacione as campanhas às oportunidades e aos resultados da operação.', kind: 'meta' }].map(({ name, subtitle, icon: Icon, text, kind }) => <section className="ws-card ws-integration" key={name}><div><span className={`ws-integration-icon ${kind}`}><Icon size={27}/></span>{kind === 'evolution' ? <Tag green={data.evolution.status === 'conectado'}>{rotuloConexao[data.evolution.status]}</Tag> : <Tag>Não conectado</Tag>}</div><h2>{name}</h2><small>{subtitle}</small><p>{text}</p><Action secondary onClick={() => setModal(kind)}>{kind !== 'evolution' ? 'Ver requisitos' : data.evolution.status === 'conectado' ? 'Gerenciar conexão' : 'Conectar WhatsApp'}<ArrowUpRight size={15}/></Action></section>)}</div><section className="ws-card ws-connection-details"><ShieldCheck size={22}/><div><h2>Sua conexão com o WhatsApp</h2><p>Conecte sua conta pelo QR Code e gerencie a conexão por aqui. Não é necessário informar sua senha.</p><p>Status: {rotuloConexao[data.evolution.status]}{data.evolution.numero ? ` · ${data.evolution.numero}` : ''}</p></div></section></>}
      {section === 'equipes' && <><div className="ws-info"><UsersRound size={18}/><p>Cadastro da equipe. Convites, acesso à plataforma e permissões dependem da implementação de autenticação no servidor.</p></div><section className="ws-card"><div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Membro</th><th>E-mail</th><th>Função planejada</th><th>Status</th><th><span className="ws-sr">Ações</span></th></tr></thead><tbody>{data.team.map(member => <tr key={member.id}><td><span className="ws-person"><span className="ws-avatar">{initials(member.title)}</span>{member.title}</span></td><td>{member.content}</td><td>{member.type}</td><td><Tag>Sem acesso</Tag></td><td><button className="ws-icon" aria-label={`Remover ${member.title}`} onClick={() => { if (confirm(`Remover “${member.title}” da equipe?`)) save({ ...data, team: data.team.filter(m => m.id !== member.id) }, 'Membro removido.', () => removerRegistro(member.id)); }}><Trash2 size={16}/></button></td></tr>)}</tbody></table></div></section></>}
      {section === 'configuracoes' && <form className="ws-card ws-form ws-settings" onSubmit={e => { e.preventDefault(); save(data, 'Preferências salvas.', () => salvarConfiguracoes(data.settings.store, data.settings.email, data.settings.timezone)); }}><div className="ws-form-heading"><Settings size={24}/><div><h2>Dados do workspace</h2><p>A identidade da sua loja dentro da AutoGrowth.</p></div></div><label>Nome da loja<input required value={data.settings.store} onChange={e => setData({ ...data, settings: { ...data.settings, store: e.target.value } })}/></label><label>E-mail de contato<input type="email" value={data.settings.email} onChange={e => setData({ ...data, settings: { ...data.settings, email: e.target.value } })}/></label><label>Fuso horário<select value={data.settings.timezone} onChange={e => setData({ ...data, settings: { ...data.settings, timezone: e.target.value } })}><option>America/Sao_Paulo</option><option>America/Manaus</option><option>America/Rio_Branco</option></select></label><p className="ws-hint">O fuso é salvo como preferência. Nesta versão, a agenda utiliza o horário local do seu navegador.</p><Action type="submit"><Check size={16}/> Salvar preferências</Action><hr/><h3>Portabilidade dos dados</h3><p className="ws-hint">Exporte os registros locais para manter uma cópia do seu workspace.</p><Action secondary onClick={() => { const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'zlo-workspace.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }}><ArrowDownLeft size={16}/> Exportar meus dados</Action><hr/><h3>Sessão</h3><p className="ws-hint">Encerrar o acesso neste dispositivo.</p><Action secondary onClick={() => { iniciarTransicao(async () => { await sair(); }); }}><X size={16}/> Sair da conta</Action></form>}
      {section === 'fipe' && <TabelaFipe/>}
      {section === 'solicitacoes' && <Solicitacoes iniciais={data.requests} onToast={setToast}/>}
      {section === 'assistente-whatsapp' && <AssistenteWhatsapp numeros={data.assistantNumbers} conexao={data.evolution} podeGerenciar={data.role === 'dono' || data.role === 'gestor'} onToast={setToast}/>}
      {section === 'estoque' && <Estoque lojaId={data.lojaId} vehicles={data.vehicles} dialogo={dialogoVeiculo} setDialogo={setDialogoVeiculo} salvar={(vehicles, mensagem, acao) => save({ ...data, vehicles }, mensagem, acao)}/>}
      {section === 'plano' && <div className="ws-config-grid"><section className="ws-card ws-plan"><Tag>Plano inicial</Tag><h2>Seu espaço para<br/><span>o próximo nível.</span></h2><p>Explore a operação da ZLO AutoGrowth antes de conectar os serviços de produção.</p><div className="ws-plan-price">Demonstração <small>Sem cobrança ativa</small></div>{['CRM com etapas e oportunidades', 'Memória e configuração do agente', 'Agenda e planejamento de conteúdo', 'Dados no banco, isolados por loja'].map(x => <p className="ws-plan-feature" key={x}><Check size={17}/>{x}</p>)}<Link className="ws-button" href="/dashboard/conexoes">Preparar integrações <ArrowUpRight size={16}/></Link></section><section className="ws-card ws-usage"><h2>Uso do workspace local</h2><p>Contadores reais dos registros deste navegador.</p>{[{ label: 'Contatos cadastrados', count: data.contacts.length }, { label: 'Registros na memória', count: data.memories.length }, { label: 'Membros cadastrados', count: data.team.length }, { label: 'Conteúdos planejados', count: data.posts.length }, { label: 'Compromissos', count: data.events.length }].map(item => <div key={item.label}><span>{item.label}</span><strong>{item.count}</strong></div>)}<div><span>Mensagens enviadas ao WhatsApp</span><strong>0</strong></div><div><span>Consumo de IA</span><strong>Não conectado</strong></div><p className="ws-hint">Nenhuma assinatura, franquia ou consumo externo está vinculado a este workspace.</p></section></div>}
      </main>
    </div>
    <div className="ws-toast-region" role="status" aria-live="polite">{toast && <div className="ws-toast"><Check size={18}/>{toast}<button className="ws-icon" onClick={() => setToast('')} aria-label="Fechar aviso"><X size={15}/></button></div>}</div>
    <dialog className="ws-dialog" ref={dialogRef} onCancel={() => setModal(null)} onClick={e => { if (e.target === e.currentTarget) setModal(null); }} aria-labelledby="ws-dialog-title"><div className="ws-dialog-heading"><div><h2 id="ws-dialog-title">{modalLabels[modal || ''] || (modal === 'evolution' ? 'Conectar WhatsApp' : 'Preparar integração Meta')}</h2></div><button className="ws-icon" onClick={() => setModal(null)} aria-label="Fechar janela"><X size={20}/></button></div>
      {modal && ['contact', 'memories', 'events', 'posts', 'team'].includes(modal) && <form className="ws-form" key={`${modal}-${editing?.id}`} onSubmit={submitEntry}><label>{modal === 'contact' || modal === 'team' ? 'Nome' : 'Título'}<input name="title" autoFocus required maxLength={120} defaultValue={editing?.name}/></label>{modal === 'contact' ? <><div className="ws-form-row"><label>WhatsApp<input name="phone" type="tel" required pattern="[+0-9() .-]{10,20}" title="Informe um número com DDD." defaultValue={editing?.phone}/></label><label>Veículo de interesse<input name="vehicle" list="ws-vehicle-options" defaultValue={editing?.vehicle}/><datalist id="ws-vehicle-options">{data.vehicles.filter(v => v.status !== 'vendido').map(v => <option key={v.id} value={`${v.brand} ${v.model} ${v.yearModel}`}/>)}</datalist></label></div><div className="ws-form-row"><label>Valor da oportunidade (R$)<CampoNumero name="value" inicial={editing?.value ?? 0} decimal/></label><label>Etapa<select name="stage" defaultValue={editing?.stage || stages[0]}>{stages.map(s => <option key={s}>{s}</option>)}</select></label></div><EntradaOportunidade contato={editing}/><div className="ws-form-row"><label>Origem<select name="source" defaultValue={editing?.source || 'WhatsApp'}>{['WhatsApp', 'Meta Ads', 'Instagram', 'Indicação', 'Site'].map(s => <option key={s}>{s}</option>)}</select></label><label>Responsável<ResponsavelSelect name="owner" nomes={data.team.map(m => m.title)} atual={editing?.owner} defaultValue={editing?.owner ?? ''}/></label></div><label>Observações<textarea name="content" rows={3} defaultValue={editing?.notes}/></label></> : <>{['events', 'posts'].includes(modal) && <label>Data {modal === 'events' && 'e horário'}<input name="date" type={modal === 'events' ? 'datetime-local' : 'date'} required/></label>}<label>{modal === 'team' ? 'E-mail' : 'Conteúdo / descrição'}{modal === 'team' ? <input name="content" type="email" required/> : <textarea name="content" required rows={4}/>}</label><label>{modal === 'team' ? 'Função planejada' : modal === 'posts' ? 'Status' : 'Categoria'}<select name="type">{(modal === 'team' ? ['Vendedor', 'Gestor', 'Marketing', 'Administrador'] : modal === 'posts' ? ['Ideia', 'Em produção', 'Pronto'] : modal === 'events' ? ['Visita', 'Test-drive', 'Retorno', 'Reunião'] : ['Empresa', 'Atendimento', 'Produtos', 'Políticas', 'Perguntas frequentes']).map(t => <option key={t}>{t}</option>)}</select></label></>}<div className="ws-dialog-actions">{editing?.id && <button type="button" className="ws-delete" onClick={() => { if (confirm(`Excluir o contato e a oportunidade de ${editing.name}?`)) { setMensagens(prev => { const resto = { ...prev }; delete resto[editing.id]; return resto; }); save({ ...data, contacts: data.contacts.filter(c => c.id !== editing.id) }, 'Contato excluído.', () => removerContato(editing.id)); setModal(null); } }}><Trash2 size={15}/> Excluir</button>}<Action secondary onClick={() => setModal(null)}>Cancelar</Action><Action type="submit"><Check size={16}/> Salvar</Action></div></form>}
      {modal === 'evolution' && <ConexaoWhatsapp inicial={data.evolution}/>}
      {['instagram', 'meta'].includes(modal || '') && <div className="ws-form"><p>A conexão com {modal === 'instagram' ? 'Instagram' : 'Meta Ads'} ainda não está disponível. Quando for liberada, você poderá autorizar o acesso à conta da sua loja.</p><ul className="ws-requirements"><li>Conta profissional do Instagram ou conta de anúncios da loja.</li><li>Acesso à conta para autorizar a conexão.</li></ul><div className="ws-info"><ShieldCheck size={18}/><p>Nenhuma autorização foi solicitada e nenhuma conta foi conectada.</p></div><Action secondary onClick={() => setModal(null)}>Entendido</Action></div>}
    </dialog>
  </div>;
  function contactTable(list: Contact[]) { return <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Contato</th><th>Veículo de interesse</th><th>Origem</th><th>Etapa</th><th>Valor</th><th><span className="ws-sr">Editar</span></th></tr></thead><tbody>{list.map(c => <tr key={c.id}><td><button className="ws-person" onClick={() => open('contact', c)}><span className="ws-avatar">{initials(c.name)}</span><span>{c.name}<small>{c.owner || 'Sem responsável'}</small></span></button></td><td>{c.vehicle || 'Não informado'}</td><td><span className="ws-source-dot"/>{c.source}</td><td><Tag green={c.stage === stages[5]}>{c.stage}</Tag></td><td className="ws-money">{money(c.value)}</td><td><button className="ws-icon" aria-label={`Editar ${c.name}`} onClick={() => open('contact', c)}><ArrowUpRight size={16}/></button></td></tr>)}</tbody></table>{!list.length && <Empty title="Nenhuma oportunidade encontrada" text="Adicione um contato ou tente outra busca."/>}</div>; }
}
