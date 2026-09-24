'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowUpRight, Bot, FileText, Image as ImageIcon, MapPin, MessageCircle, Mic, MoreHorizontal, Search, SendHorizontal, Smile, UserRound, Video, type LucideIcon } from 'lucide-react';
import type { Contact, Message, MessageType } from './data';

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

function previa(m: Message) {
  const midia = m.type !== 'texto' ? MIDIA[m.type]?.rotulo : null;
  const texto = midia ? `${midia}${m.content ? `: ${m.content}` : ''}` : m.content;
  return m.author === 'loja' ? `Você: ${texto}` : m.author === 'agente' ? `IA: ${texto}` : texto;
}

export function Atendimento({ contacts, messages, connected, agentEnabled, onEdit, onSend, onToggleIa }: {
  contacts: Contact[];
  messages: Record<string, Message[]>;
  connected: boolean;
  agentEnabled: boolean;
  onEdit: (c: Contact) => void;
  onSend: (contactId: string, text: string) => void;
  onToggleIa: (contactId: string, paused: boolean) => void;
}) {
  const [busca, setBusca] = useState('');
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const fimRef = useRef<HTMLDivElement>(null);
  const textoRef = useRef<HTMLTextAreaElement>(null);

  const ultima = (c: Contact) => messages[c.id]?.at(-1);
  const termo = busca.trim().toLowerCase();
  // Sem busca: só quem tem conversa, mais recente primeiro. Com busca: qualquer
  // contato, para começar uma conversa nova.
  const lista = contacts
    .filter(c => (termo ? `${c.name} ${c.phone} ${c.vehicle}`.toLowerCase().includes(termo) : Boolean(ultima(c))))
    .sort((a, b) => (ultima(b)?.at ?? '').localeCompare(ultima(a)?.at ?? ''));

  const contato = contacts.find(c => c.id === selecionado) ?? null;
  const conversa = contato ? messages[contato.id] ?? [] : [];

  useEffect(() => { fimRef.current?.scrollIntoView({ block: 'end' }); }, [selecionado, conversa.length]);

  function enviar(e?: FormEvent) {
    e?.preventDefault();
    const campo = textoRef.current;
    if (!contato || !campo || !campo.value.trim()) return;
    onSend(contato.id, campo.value.trim());
    campo.value = '';
    campo.style.height = '';
  }
  function teclado(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) enviar(e);
  }

  const iaAtendendo = agentEnabled && contato && !contato.iaPaused;

  return <section className={`in-root ${contato ? 'tem-conversa' : ''}`}>
    <div className="in-lista">
      <label className="ws-search"><Search size={16}/><input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar ou iniciar conversa" aria-label="Buscar conversa"/></label>
      <div className="in-itens">
        {lista.length === 0 && <p className="in-vazio">{termo ? 'Nenhum contato encontrado.' : connected ? 'As conversas do WhatsApp aparecem aqui assim que chegarem.' : 'Conecte o WhatsApp da loja para ver as conversas aqui.'}</p>}
        {lista.map(c => {
          const m = ultima(c);
          return <button key={c.id} className={c.id === selecionado ? 'ativo' : ''} onClick={() => setSelecionado(c.id)}>
            <span className="ws-avatar">{iniciais(nomeDe(c))}</span>
            <span className="in-item-texto">
              <span className="in-item-topo"><strong>{nomeDe(c)}</strong>{m && <time dateTime={m.at}>{quandoNaLista(m.at)}</time>}</span>
              <span className="in-item-previa">{m ? previa(m) : formatarFone(c.phone) || 'Sem mensagens'}</span>
            </span>
          </button>;
        })}
      </div>
    </div>

    <div className="in-conversa">
      {contato ? <>
        <header className="in-cabecalho">
          <button className="ws-icon in-voltar" onClick={() => setSelecionado(null)} aria-label="Voltar para a lista"><ArrowLeft size={19}/></button>
          <span className="ws-avatar">{iniciais(nomeDe(contato))}</span>
          <div className="in-cabecalho-texto"><h2>{nomeDe(contato)}</h2><p>{[nomeDe(contato) !== formatarFone(contato.phone) && formatarFone(contato.phone), contato.stage].filter(Boolean).join(' · ')}</p></div>
          {agentEnabled && <div className={`in-ia ${iaAtendendo ? 'ligada' : ''}`}>
            <span><Bot size={15}/>{iaAtendendo ? 'IA atendendo' : 'IA pausada'}</span>
            <button type="button" onClick={() => onToggleIa(contato.id, !contato.iaPaused)}>{iaAtendendo ? 'Assumir conversa' : 'Devolver para a IA'}</button>
          </div>}
          <button className="ws-icon" onClick={() => onEdit(contato)} aria-label="Editar contato"><MoreHorizontal size={19}/></button>
        </header>

        <div className="in-mensagens">
          {conversa.length === 0 && <p className="in-vazio">Nenhuma mensagem ainda. Escreva abaixo para começar a conversa.</p>}
          {conversa.map((m, i) => {
            const midia = m.type !== 'texto' ? MIDIA[m.type] : null;
            const Icone = midia?.icon;
            return <div key={m.id} className="in-bloco">
              {(i === 0 || diaDe(conversa[i - 1].at) !== diaDe(m.at)) && <p className="in-dia">{rotuloDia(m.at)}</p>}
              <div className={`in-bolha ${m.author} ${m.status === 'falhou' && m.author === 'loja' ? 'falhou' : ''}`}>
                {m.author === 'agente' && <span className="in-autor"><Bot size={13}/> IA</span>}
                {Icone && <span className="in-midia"><Icone size={16}/>{midia.rotulo}</span>}
                {m.content && <p>{m.content}</p>}
                <small>
                  {m.status === 'enviando' ? 'Enviando…' : m.author === 'loja' && m.status === 'falhou' ? 'Não enviada' : hora(m.at)}
                </small>
              </div>
            </div>;
          })}
          <div ref={fimRef}/>
        </div>

        {connected ? <form className="in-compor" onSubmit={enviar}>
          <textarea ref={textoRef} rows={1} maxLength={4000} placeholder="Escreva uma mensagem" aria-label="Mensagem" onKeyDown={teclado}
            onInput={e => { const t = e.currentTarget; t.style.height = ''; t.style.height = `${Math.min(t.scrollHeight, 160)}px`; }}/>
          <button className="ws-button" type="submit" aria-label="Enviar mensagem"><SendHorizontal size={17}/></button>
          {iaAtendendo && <p className="in-aviso">Ao responder, a IA pausa nesta conversa.</p>}
        </form> : <div className="in-desconectado"><p>O WhatsApp da loja não está conectado. As mensagens antigas continuam aqui, mas não dá para responder.</p><Link className="ws-text-link" href="/dashboard/conexoes">Conectar WhatsApp <ArrowUpRight size={14}/></Link></div>}
      </> : <div className="in-placeholder"><MessageCircle size={28}/><h3>Selecione uma conversa</h3><p>As mensagens do WhatsApp da loja aparecem aqui em tempo real.</p></div>}
    </div>
  </section>;
}
