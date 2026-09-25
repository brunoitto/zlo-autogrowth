'use client';

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { CheckCircle2, Circle, FileText, Loader2, Send, Sparkles } from 'lucide-react';
import { conversarEntrevista } from '@/lib/acoes/conhecimento';
import { etapas, type Entrevista, type Turno } from '@/lib/conhecimento';
import { Markdown } from './markdown';

type Props = {
  inicial: Entrevista;
  podeEditar: boolean;
  onAtualizar: (dados: Pick<Entrevista, 'respostas' | 'status' | 'conversa'>) => void;
  onVerRespostas: () => void;
};

export function EntrevistaChat({ inicial, podeEditar, onAtualizar, onVerRespostas }: Props) {
  const [conversa, setConversa] = useState<Turno[]>(inicial.conversa);
  const [respostas, setRespostas] = useState(inicial.respostas);
  const [status, setStatus] = useState(inicial.status);
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const [pensando, iniciar] = useTransition();
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => { fim.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [conversa.length, pensando]);

  function turno(mensagem: string) {
    setErro('');
    const antes = conversa;
    if (mensagem) setConversa([...antes, { autor: 'loja', texto: mensagem }]);
    setTexto('');
    iniciar(async () => {
      const r = await conversarEntrevista(mensagem);
      if (!r.ok) {
        setErro(r.erro);
        setConversa(antes);
        setTexto(mensagem);
        return;
      }
      const nova = [...antes, ...(mensagem ? [{ autor: 'loja' as const, texto: mensagem }] : []), r.resposta];
      setConversa(nova);
      setRespostas(r.respostas);
      setStatus(r.status);
      onAtualizar({ respostas: r.respostas, status: r.status, conversa: nova });
    });
  }

  function enviar(e?: FormEvent) {
    e?.preventDefault();
    if (texto.trim() && !pensando) turno(texto.trim());
  }

  return <div className="kb-chat-grade">
    <section className="ws-card kb-chat">
      <div className="kb-chat-log" aria-live="polite">
        {!conversa.length && !pensando && <div className="kb-chat-inicio">
          <span className="ws-large-symbol"><Sparkles size={28}/></span>
          <h2>Vamos conhecer a sua loja</h2>
          <p>A Assistente ZLO vai te fazer algumas perguntas, como numa conversa de WhatsApp. Leva uns 15 minutos e você pode parar e continuar depois. Com as suas respostas, ela monta a base de conhecimento da loja — com as suas palavras.</p>
          {podeEditar
            ? <button type="button" className="ws-button" onClick={() => turno('')}><Sparkles size={15}/> Começar entrevista</button>
            : <p className="ws-hint">Só o dono ou o gestor respondem a entrevista.</p>}
          <button type="button" className="ws-text-link" onClick={onVerRespostas}>Prefere responder por escrito? Abra o formulário.</button>
        </div>}
        {conversa.map((t, i) => <Bolha key={i} turno={t}/>)}
        {pensando && <div className="kb-bolha ia kb-digitando" aria-label="A Assistente está escrevendo"><i/><i/><i/></div>}
        <div ref={fim}/>
      </div>

      {erro && <p className="ws-erro kb-chat-erro" role="alert">{erro}</p>}
      {status === 'enviada' && <p className="adm-ok kb-chat-aviso" role="status"><Loader2 size={14} className="ws-girando"/> Entrevista concluída. A base está sendo montada — os arquivos aparecem na aba Arquivos em alguns minutos.</p>}

      {podeEditar && conversa.length > 0 && <form className="kb-chat-entrada" onSubmit={enviar}>
        <textarea
          rows={2} value={texto} maxLength={4000} placeholder="Escreva sua resposta… (Enter envia, Shift+Enter quebra a linha)" aria-label="Sua resposta"
          onChange={e => setTexto(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(); } }}
        />
        <button type="submit" className="ws-button" aria-label="Enviar" disabled={pensando || !texto.trim()}>{pensando ? <Loader2 size={16} className="ws-girando"/> : <Send size={16}/>}</button>
      </form>}
    </section>

    <aside className="ws-card kb-chat-lado">
      <h3>Roteiro</h3>
      <ul>
        {etapas.map(e => {
          const feitas = e.perguntas.filter(p => respostas[p.id]).length;
          const completa = feitas === e.perguntas.length;
          return <li key={e.id} className={completa ? 'feita' : ''}>
            {completa ? <CheckCircle2 size={15}/> : <Circle size={15}/>}
            <span>{e.titulo}</span><small>{feitas}/{e.perguntas.length}</small>
          </li>;
        })}
      </ul>
      <button type="button" className="ws-button secondary" onClick={onVerRespostas}><FileText size={15}/> Ver respostas organizadas</button>
    </aside>
  </div>;
}

/** Fala da IA vem com **negrito** e listas; a do lojista fica como ele escreveu. */
export function Bolha({ turno }: { turno: Turno }) {
  return turno.autor === 'ia'
    ? <div className="kb-bolha ia"><Markdown texto={turno.texto}/></div>
    : <div className="kb-bolha loja">{turno.texto}</div>;
}
