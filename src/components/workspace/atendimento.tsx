'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, Bot, Check, CheckCheck, FileText, Hand, Image as ImageIcon, MapPin, MessageCircle, Mic, MoreHorizontal, Phone, PanelRight, X, Users, Instagram, Globe, Search, SendHorizontal, Smile, UserRound, Video, type LucideIcon } from 'lucide-react';
import { ResponsavelSelect } from './responsavel-select';
import { nomeAssinatura, separarAssinatura } from '@/lib/assinatura-atendimento';
import { linkWhatsapp, reais } from '@/lib/crm';
import type { Contact, Message, MessageType } from './data';

export function WhatsappIcon({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.5L3 20.5l1.3-4.7A8.5 8.5 0 1 1 20.5 11.7Z"/><path d="M8 7.5c-.8.4-1 1.5-.4 2.8 1.1 2.5 3 4.4 5.5 5.3 1.2.5 2.4.1 2.8-.7l.3-1-2.6-1.3-.9 1c-1.5-.6-2.5-1.6-3.1-3l.8-.9-1.2-2.5Z"/></svg>;
}
function Canal({ origem }: { origem: string }) {
  const whatsapp = origem.toLowerCase() === 'whatsapp';
  const Icon = whatsapp ? WhatsappIcon : origem === 'Instagram' ? Instagram : origem === 'Site' ? Globe : Users;
  return <span className={`in-canal ${whatsapp ? 'whatsapp' : ''}`}><Icon size={13}/>{origem || 'Origem não informada'}</span>;
}
function Avatar({ contato }: { contato: Contact }) {
  return <span className="in-avatar"><span className="ws-avatar">{iniciais(nomeDe(contato))}</span>{contato.source.toLowerCase() === 'whatsapp' && <span className="in-avatar-canal"><WhatsappIcon size={12}/></span>}</span>;
}

/** Os tiques do WhatsApp: um = enviada, dois = entregue, dois azuis = lida.
 * Lida depende do cliente não ter desligado a confirmação de leitura. */
function Tiques({ entrega }: { entrega?: 'entregue' | 'lida' }) {
  const rotulo = entrega === 'lida' ? 'Lida' : entrega === 'entregue' ? 'Entregue' : 'Enviada';
  const Icone = entrega ? CheckCheck : Check;
  return <span className={`in-tiques ${entrega ?? ''}`} role="img" aria-label={rotulo} title={rotulo}><Icone size={15}/></span>;
}

const MIDIA: Partial<Record<MessageType, { icon: LucideIcon; rotulo: string }>> = {
  audio: { icon: Mic, rotulo: 'Áudio' },
  imagem: { icon: ImageIcon, rotulo: 'Foto' },
  video: { icon: Video, rotulo: 'Vídeo' },
  documento: { icon: FileText, rotulo: 'Documento' },
  figurinha: { icon: Smile, rotulo: 'Figurinha' },
  localizacao: { icon: MapPin, rotulo: 'Localização' },
  contato: { icon: UserRound, rotulo: 'Contato' },
  outro: { icon: MessageCircle, rotulo: 'Mensagem' },
};

/** '5511999999999' → '+55 (11) 99999-9999'. Outros formatos passam como vieram. */
export function formatarFone(numero: string) {
  const d = numero.replace(/\D/g, '');
  if (d.length === 12 || d.length === 13) return `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, -4)}-${d.slice(-4)}`;
  if (d.length === 10 || d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}`;
  return numero;
}

/** Contato criado pelo webhook sem pushName fica com o número como nome. */
const nomeDe = (c: Contact) => (c.name.replace(/\D/g, '') === c.name && c.name ? formatarFone(c.name) : c.name);
const iniciais = (nome: string) => nome.replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '#';

const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const diaDe = (iso: string) => new Date(iso).toDateString();
function rotuloDia(iso: string) {
  const d = new Date(iso);
  const hoje = new Date();
  const ontem = new Date(); ontem.setDate(hoje.getDate() - 1);
  if (d.toDateString() === hoje.toDateString()) return 'Hoje';
  if (d.toDateString() === ontem.toDateString()) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: d.getFullYear() === hoje.getFullYear() ? undefined : 'numeric' });
}
/** Hora na lista: hoje mostra a hora; antes disso, a data curta. */
const quandoNaLista = (iso: string) => (diaDe(iso) === new Date().toDateString() ? hora(iso) : new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }));

/** 'Pausada por você às 14:32', 'Pausada pelo WhatsApp da loja em 24/09 às 09:10'. */
function autoriaPausa(c: Contact, usuario: string) {
  const por = !c.iaPausedBy ? '' : c.iaPausedBy === 'whatsapp' ? ' pelo WhatsApp da loja'
    : c.iaPausedBy === usuario ? ' por você' : ` por ${c.iaPausedBy}`;
  const quando = !c.iaPausedAt ? '' : diaDe(c.iaPausedAt) === new Date().toDateString() ? ` às ${hora(c.iaPausedAt)}`
    : ` em ${new Date(c.iaPausedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hora(c.iaPausedAt)}`;
  return `Pausada${por}${quando}`;
}

function previa(m: Message) {
  const midia = m.type !== 'texto' ? MIDIA[m.type]?.rotulo : null;
  const texto = midia ? `${midia}${m.content ? `: ${m.content}` : ''}` : m.content;
  return m.author === 'loja' ? `Você: ${texto}` : m.author === 'agente' ? `IA: ${texto}` : texto;
}

export function Atendimento({ contacts, messages, connected, agentEnabled, usuario, connectionHref = '/dashboard/conexoes', commercial = false, renderDetails, onConnect, responsaveis = [], onAssign, equipeHref, onManageTeam, onEdit, onSend, onToggleIa }: {
  responsaveis?: string[];
  onAssign?: (contactId: string, nome: string) => Promise<void>;
  equipeHref?: string;
  onManageTeam?: () => void;
  commercial?: boolean;
  renderDetails?: (contact: Contact) => ReactNode;
  onConnect?: () => void;
  connectionHref?: string;
  contacts: Contact[];
  messages: Record<string, Message[]>;
  connected: boolean;
  agentEnabled: boolean;
  usuario: string;
  onEdit: (c: Contact) => void;
  onSend: (contactId: string, text: string) => void | Promise<void>;
  onToggleIa: (contactId: string, paused: boolean) => void;
}) {
  const [atribuindo, setAtribuindo] = useState(false);
  const [erroResponsavel, setErroResponsavel] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState('');
  const [perfil, setPerfil] = useState(false);
  const [todosContatos, setTodosContatos] = useState(commercial);
  const [canal, setCanal] = useState('');
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<'todas' | 'ia' | 'humano'>('todas');
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const fimRef = useRef<HTMLDivElement>(null);
  const textoRef = useRef<HTMLTextAreaElement>(null);

  const ultima = (c: Contact) => messages[c.id]?.at(-1);
  const termo = busca.trim().toLowerCase();
  // Sem busca: só quem tem conversa, mais recente primeiro. Com busca: qualquer
  // contato, para começar uma conversa nova.
  const lista = contacts
    .filter(c => (termo ? `${c.name} ${c.phone} ${c.vehicle}`.toLowerCase().includes(termo) : todosContatos || Boolean(ultima(c))))
    .filter(c => !canal || c.source === canal)
    .filter(c => filtro === 'todas' || (filtro === 'humano') === c.iaPaused)
    .sort((a, b) => (ultima(b)?.at ?? '').localeCompare(ultima(a)?.at ?? ''));

  const contato = contacts.find(c => c.id === selecionado) ?? null;
  const responsavelValido = Boolean(contato?.owner && responsaveis.includes(contato.owner) && nomeAssinatura(contato.owner));
  const conversa = contato ? messages[contato.id] ?? [] : [];

  useEffect(() => { fimRef.current?.scrollIntoView({ block: 'end' }); }, [selecionado, conversa.length]);

  async function enviar(e?: FormEvent) {
    e?.preventDefault();
    const campo = textoRef.current;
    if (enviando || atribuindo || !responsavelValido || !contato || !campo || !campo.value.trim()) return;
    const texto = campo.value.trim();
    setEnviando(true); setErroEnvio('');
    try {
      await onSend(contato.id, texto);
      if (campo.value.trim() === texto) { campo.value = ''; campo.style.height = ''; }
    } catch (erro) {
      setErroEnvio(erro instanceof Error ? erro.message : 'Não foi possível enviar. Tente novamente.');
    } finally { setEnviando(false); }
  }
  function teclado(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) enviar(e);
  }

  const iaAtendendo = agentEnabled && contato && !contato.iaPaused;
  const comConversa = contacts.filter(c => ultima(c));
  const FILTROS = [
    { id: 'todas', rotulo: 'Todas', total: comConversa.length },
    { id: 'ia', rotulo: 'Com a IA', total: comConversa.filter(c => !c.iaPaused).length },
    { id: 'humano', rotulo: 'Com atendente', total: comConversa.filter(c => c.iaPaused).length },
  ] as const;

  return <section className={`in-root ${contato ? 'tem-conversa' : ''} ${perfil ? 'perfil-aberto' : ''}`}>
    <div className="in-lista">
      <div className="in-lista-titulo"><h2>Conversas <span>{commercial ? contacts.length : comConversa.length}</span></h2>{!commercial && <button className="ws-icon" type="button" aria-label="Mostrar todos os contatos" aria-pressed={todosContatos} onClick={() => setTodosContatos(v => !v)}><Users size={18}/></button>}</div>
      <label className="ws-search"><Search size={16}/><input value={busca} onChange={e => setBusca(e.target.value)} placeholder={commercial ? 'Buscar conversa' : 'Buscar ou iniciar conversa'} aria-label="Buscar conversa"/></label>
      {!commercial && <div className="in-filtros" role="group" aria-label="Filtrar conversas">{FILTROS.map(f => <button key={f.id} type="button" aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>{f.rotulo}<span>{f.total}</span></button>)}</div>}
      <label className="in-canal-filtro"><span>Origem</span><select aria-label="Filtrar por origem" value={canal} onChange={e => setCanal(e.target.value)}><option value="">Todos os canais</option>{[...new Set(contacts.map(c => c.source).filter(Boolean))].sort().map(c => <option key={c}>{c}</option>)}</select></label>
      {todosContatos && !commercial && <p className="in-contatos-aviso">Todos os contatos · selecione para conversar</p>}
      <div className="in-itens">
        {lista.length === 0 && <p className="in-vazio">{termo ? 'Nenhum contato encontrado.' : filtro === 'humano' ? 'Nenhuma conversa com atendente no momento.' : filtro === 'ia' ? 'Nenhuma conversa com a IA no momento.' : connected ? 'As conversas do WhatsApp aparecem aqui assim que chegarem.' : commercial ? 'Conecte o WhatsApp comercial da ZLO para receber conversas.' : 'Conecte o WhatsApp da loja para ver as conversas aqui.'}</p>}
        {lista.map(c => {
          const m = ultima(c);
          return <button key={c.id} className={c.id === selecionado ? 'ativo' : ''} onClick={() => { setSelecionado(c.id); setErroEnvio(''); setErroResponsavel(''); }}>
            <Avatar contato={c}/>
            <span className="in-item-texto">
              <span className="in-item-topo"><strong>{nomeDe(c)}</strong>{m && <time dateTime={m.at}>{quandoNaLista(m.at)}</time>}</span>
              <span className="in-item-previa">{m ? previa(m) : formatarFone(c.phone) || 'Sem mensagens'}</span>
              {c.iaPaused && <span className="in-item-humano" title={autoriaPausa(c, usuario)}><Hand size={11}/>{c.iaPausedBy === 'whatsapp' ? 'Respondida pelo celular' : c.iaPausedBy === usuario ? 'Com você' : c.iaPausedBy ? `Com ${c.iaPausedBy.split('@')[0]}` : 'Atendente no controle'}</span>}
            </span>
          </button>;
        })}
      </div>
    </div>

    <div className="in-conversa">
      {contato ? <>
        <header className="in-cabecalho">
          <button className="ws-icon in-voltar" onClick={() => setSelecionado(null)} aria-label="Voltar para a lista"><ArrowLeft size={19}/></button>
          <Avatar contato={contato}/>
          <div className="in-cabecalho-texto"><h2>{nomeDe(contato)}</h2><Canal origem={contato.source}/></div>
          {!commercial && <div className={`in-ia ${iaAtendendo ? 'ligada' : ''}`}>
            <span><Bot size={15}/>{contato.iaPaused ? 'IA pausada' : agentEnabled ? 'IA atendendo' : 'IA desligada'}</span>
            <button type="button" onClick={() => onToggleIa(contato.id, !contato.iaPaused)}>{contato.iaPaused ? <><Bot size={14}/>Devolver para a IA</> : <><Hand size={14}/>Pausar IA</>}</button>
          </div>}
          <button className="ws-icon in-perfil-toggle" aria-label="Informações do lead" aria-expanded={perfil} onClick={() => setPerfil(v => !v)}><PanelRight size={19}/></button>
          <button className="ws-icon" onClick={() => onEdit(contato)} aria-label="Editar contato"><MoreHorizontal size={19}/></button>
        </header>

        {contato.iaPaused && <div className="in-pausa" role="status"><Hand size={16}/><p><strong>IA pausada nesta conversa.</strong> {autoriaPausa(contato, usuario)}. A IA não responde este cliente até alguém devolver.</p><button type="button" onClick={() => onToggleIa(contato.id, false)}>Devolver para a IA</button></div>}
        <div className="in-mensagens">
          {conversa.length === 0 && <p className="in-vazio">Nenhuma mensagem ainda. Escreva abaixo para começar a conversa.</p>}
          {conversa.map((m, i) => {
            const midia = m.type !== 'texto' ? MIDIA[m.type] : null;
            const Icone = midia?.icon;
            const assinatura = m.author === 'loja' ? separarAssinatura(m.content) : null;
            return <div key={m.id} className="in-bloco">
              {(i === 0 || diaDe(conversa[i - 1].at) !== diaDe(m.at)) && <p className="in-dia">{rotuloDia(m.at)}</p>}
              <div className={`in-bolha ${m.author} ${m.status === 'falhou' && m.author === 'loja' ? 'falhou' : ''}`}>
                {m.author === 'agente' && <span className="in-autor"><Bot size={13}/> IA</span>}
                {Icone && <span className="in-midia"><Icone size={16}/>{midia.rotulo}</span>}
                {m.content && <p>{assinatura ? <><strong>{assinatura.nome}</strong><br/>{assinatura.mensagem}</> : m.content}</p>}
                <small>
                  {m.status === 'enviando' ? 'Enviando…' : m.author === 'loja' && m.status === 'falhou' ? 'Não enviada' : hora(m.at)}
                  {m.author !== 'cliente' && m.status === 'processada' && <Tiques entrega={m.delivery}/>}
                </small>
              </div>
            </div>;
          })}
          <div ref={fimRef}/>
        </div>

        {connected ? <form className="in-compor" onSubmit={enviar}>
          <div className="in-assinatura-envio">{responsavelValido ? <>Mensagem assinada por <strong>{nomeAssinatura(contato.owner)}</strong></> : <><span>Selecione um responsável para enviar.</span><button type="button" className="ws-text-link" onClick={() => { setPerfil(true); requestAnimationFrame(() => document.getElementById('in-responsavel')?.focus()); }}>Adicionar responsável</button></>}</div>
          <textarea key={contato.id} ref={textoRef} disabled={enviando || atribuindo} rows={1} maxLength={4000} placeholder="Escreva uma mensagem" aria-label="Mensagem" onKeyDown={teclado}
            onInput={e => { const t = e.currentTarget; t.style.height = ''; t.style.height = `${Math.min(t.scrollHeight, 160)}px`; }}/>
          <button className="ws-button" type="submit" disabled={enviando || atribuindo || !responsavelValido} aria-label={enviando ? 'Enviando mensagem' : 'Enviar mensagem'}><SendHorizontal size={17}/></button>
          {erroEnvio && <p className="in-aviso ws-erro" role="alert">{erroEnvio}</p>}
          {iaAtendendo && <p className="in-aviso">Ao responder, a IA pausa nesta conversa.</p>}
        </form> : <div className="in-desconectado"><p>O WhatsApp {commercial ? 'comercial da ZLO' : 'da loja'} não está conectado. As mensagens antigas continuam aqui, mas não dá para responder.</p>{onConnect ? <button type="button" className="ws-text-link" onClick={onConnect}>Conectar WhatsApp <ArrowUpRight size={14}/></button> : commercial ? <span>Peça a um administrador para conectar o número comercial.</span> : <Link className="ws-text-link" href={connectionHref}>Conectar WhatsApp <ArrowUpRight size={14}/></Link>}</div>}
      </> : <div className="in-placeholder"><MessageCircle size={28}/><h3>Selecione uma conversa</h3><p>{commercial ? 'Somente pessoas que enviaram uma mensagem ao WhatsApp comercial da ZLO aparecem aqui.' : 'As mensagens do WhatsApp da loja aparecem aqui em tempo real.'}</p></div>}
    </div>
    {contato && <aside className="in-perfil" aria-label="Informações do lead">
      <div className="in-perfil-titulo"><h2>Informações do lead</h2><button className="ws-icon in-fechar-perfil" aria-label="Fechar informações" onClick={() => setPerfil(false)}><X size={18}/></button></div>
      <section className="in-perfil-card"><div className="in-perfil-identidade"><Avatar contato={contato}/><div><h3>{nomeDe(contato)}</h3><Canal origem={contato.source}/></div></div>
        <div className="in-perfil-acoes">{contato.phone && <><a href={linkWhatsapp(contato.phone.replace(/\D/g, ''))} target="_blank" rel="noreferrer" aria-label="Abrir no WhatsApp" className="in-whatsapp-link"><WhatsappIcon size={19}/></a><a href={`tel:${contato.phone.replace(/[^+0-9]/g, '')}`} aria-label="Ligar para o lead"><Phone size={17}/></a></>}<button type="button" onClick={() => onEdit(contato)} aria-label="Editar lead"><UserRound size={17}/></button></div>
        <span className="ws-tag">{contato.stage}</span>
      </section>
      <section className="in-perfil-card in-responsavel"><label htmlFor="in-responsavel">Responsável pelo atendimento</label><ResponsavelSelect id="in-responsavel" nomes={responsaveis} atual={contato.owner} value={contato.owner} disabled={atribuindo || enviando || !onAssign} onChange={async e => {
        if (!onAssign) return;
        setAtribuindo(true); setErroResponsavel('');
        try { await onAssign(contato.id, e.target.value); }
        catch (erro) { setErroResponsavel(erro instanceof Error ? erro.message : 'Não foi possível atribuir o responsável.'); }
        finally { setAtribuindo(false); }
      }}/>{atribuindo && <p role="status" className="in-notas">Salvando responsável…</p>}{erroResponsavel && <p role="alert" className="ws-erro">{erroResponsavel}</p>}{!responsaveis.length && <p className="in-notas">Cadastre as pessoas da equipe para escolher quem vai atender.</p>}{onManageTeam ? <button type="button" className="ws-text-link" onClick={onManageTeam}>Gerenciar equipe</button> : equipeHref && <Link className="ws-text-link" href={equipeHref}>Gerenciar equipe <ArrowUpRight size={13}/></Link>}</section>
      {renderDetails ? renderDetails(contato) : <><section className="in-perfil-card"><h3>Sobre o contato</h3><dl><div><dt>Telefone principal</dt><dd>{formatarFone(contato.phone) || 'Não informado'}</dd></div><div><dt>Responsável</dt><dd>{contato.owner || 'Não atribuído'}</dd></div><div><dt>Origem do lead</dt><dd><Canal origem={contato.source}/></dd></div></dl><button type="button" className="ws-button secondary" onClick={() => onEdit(contato)}>Editar perfil <ArrowUpRight size={14}/></button></section>
      <section className="in-perfil-card"><h3>Oportunidade</h3><dl><div><dt>Veículo de interesse</dt><dd>{contato.vehicle || 'Não informado'}</dd></div><div><dt>Valor da oportunidade</dt><dd>{reais(contato.value)}</dd></div><div><dt>Entrada disponível</dt><dd>{contato.downPayment == null ? 'Não informada' : reais(contato.downPayment)}</dd></div><div><dt>Veículo na troca</dt><dd>{contato.hasTradeIn == null ? 'Não informado' : contato.hasTradeIn ? contato.tradeInVehicle || 'Sim' : 'Não'}</dd></div></dl></section>
      <section className="in-perfil-card"><h3>Observações</h3><p className="in-notas">{contato.notes || 'Nenhuma observação registrada.'}</p></section></>}
    </aside>}
  </section>;
}
