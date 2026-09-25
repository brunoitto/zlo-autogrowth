'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Check, Clock, Inbox, Loader2, ShieldCheck } from 'lucide-react';
import { abrirSolicitacao } from '@/lib/acoes/workspace';
import { categoriasSolicitacao, statusSolicitacao, type Solicitacao } from './data';

const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const emAberto = (s: Solicitacao) => s.status === 'aberta' || s.status === 'em_andamento';

export function Solicitacoes({ iniciais, onToast }: { iniciais: Solicitacao[]; onToast: (texto: string) => void }) {
  const [lista, setLista] = useState(iniciais);
  const [erro, setErro] = useState('');
  const [enviando, iniciar] = useTransition();
  const abertas = lista.filter(emAberto).length;

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const campos = new FormData(form);
    setErro('');
    iniciar(async () => {
      const r = await abrirSolicitacao(String(campos.get('categoria') ?? ''), String(campos.get('titulo') ?? ''), String(campos.get('descricao') ?? ''), campos.get('urgente') === 'on');
      if (!r.ok) { setErro(r.erro); return; }
      setLista(prev => [r.solicitacao, ...prev]);
      form.reset();
      onToast('Solicitação enviada. A equipe ZLO responde em até 48h.');
    });
  }

  return <>
    <div className="ws-info">
      <Clock size={18}/>
      <p>Precisa de um ajuste no agente de IA, no site, nas campanhas ou nos criativos? Abra uma solicitação aqui: a equipe ZLO responde em até <strong>48 horas</strong> e você acompanha o andamento nesta tela.</p>
    </div>

    <div className="ws-config-grid">
      <form className="ws-card ws-form" onSubmit={enviar}>
        <div className="ws-form-heading">
          <span className="ws-tile-icon"><Inbox size={24}/></span>
          <div><h2>Nova solicitação</h2><p>Quanto mais detalhe, mais rápido resolvemos.</p></div>
        </div>
        <div className="ws-form-row">
          <label>Assunto<select name="categoria" required defaultValue="">
            <option value="" disabled>Escolha…</option>
            {Object.entries(categoriasSolicitacao).map(([id, rotulo]) => <option key={id} value={id}>{rotulo}</option>)}
          </select></label>
          <label>Título<input name="titulo" required minLength={3} maxLength={120} placeholder="Ex.: Agente informar feirão de sábado"/></label>
        </div>
        <label>O que você precisa<textarea name="descricao" required rows={5} maxLength={4000} placeholder="Descreva o pedido, datas, valores e exemplos, se tiver."/></label>
        <label className="ws-sol-urgente"><input type="checkbox" name="urgente"/> É urgente (afeta vendas hoje)</label>
        {erro && <p className="ws-erro" role="alert">{erro}</p>}
        <button type="submit" className="ws-button" disabled={enviando}>{enviando ? <Loader2 size={16} className="ws-girando"/> : <Check size={16}/>} Enviar solicitação</button>
      </form>

      <section className="ws-card ws-aw-exemplos">
        <div className="ws-card-header"><div><h2>Exemplos de pedido</h2><p>O que a equipe ZLO faz por você.</p></div></div>
        <ul>
          <li><ShieldCheck size={15}/>Mudar o tom ou as instruções do agente de IA</li>
          <li><ShieldCheck size={15}/>Incluir uma promoção ou um feirão no atendimento</li>
          <li><ShieldCheck size={15}/>Trocar fotos, textos ou banners do site</li>
          <li><ShieldCheck size={15}/>Subir uma campanha para um veículo específico</li>
          <li><ShieldCheck size={15}/>Criar artes e vídeos para as redes sociais</li>
        </ul>
      </section>
    </div>

    <section className="ws-card">
      <div className="ws-card-header"><div><h2>Suas solicitações</h2><p>{lista.length ? `${abertas} em aberto · ${lista.length} no total` : 'Nenhuma solicitação ainda.'}</p></div></div>
      {lista.length > 0 && <div className="ws-sol-lista">{lista.map(s => {
        const atrasada = emAberto(s) && new Date(s.deadline) < new Date();
        return <article key={s.id} className="ws-sol">
          <div className="ws-sol-topo">
            <span className={`ws-tag ${s.status === 'concluida' ? 'green' : ''}`}>{statusSolicitacao[s.status] ?? s.status}</span>
            <span className="ws-tag">{categoriasSolicitacao[s.category] ?? s.category}</span>
            {s.priority === 'urgente' && <span className="ws-tag ws-sol-alerta">Urgente</span>}
            <small>Aberta em {dataHora(s.createdAt)}{emAberto(s) && <> · {atrasada ? 'prazo vencido' : `resposta até ${dataHora(s.deadline)}`}</>}{s.doneAt && <> · concluída em {dataHora(s.doneAt)}</>}</small>
          </div>
          <h3>{s.title}</h3>
          <p>{s.description}</p>
          {s.answer && <div className="ws-sol-resposta"><strong>Resposta da ZLO</strong><p>{s.answer}</p></div>}
        </article>;
      })}</div>}
    </section>
  </>;
}
