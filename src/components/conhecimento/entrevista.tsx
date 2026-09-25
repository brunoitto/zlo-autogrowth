'use client';

import { useState, useTransition } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Save, Send } from 'lucide-react';
import { salvarEntrevistaAdmin } from '@/lib/acoes/admin';
import { salvarEntrevista } from '@/lib/acoes/conhecimento';
import { etapas, obrigatorias, statusEntrevista, type Entrevista as Dados } from '@/lib/conhecimento';

type Props =
  | { modo: 'admin'; lojaId: string; inicial: Dados }
  | { modo: 'loja'; podeEditar: boolean; inicial: Dados; onSalvo?: (respostas: Dados['respostas'], status: Dados['status']) => void };

const total = etapas.reduce((n, e) => n + e.perguntas.length, 0);
const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function Entrevista(props: Props) {
  const editavel = props.modo === 'admin' || props.podeEditar;
  const [respostas, setRespostas] = useState(props.inicial.respostas);
  const [status, setStatus] = useState(props.inicial.status);
  const [passo, setPasso] = useState(0);
  const [sujo, setSujo] = useState(false);
  const [retorno, setRetorno] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  const etapa = etapas[passo];
  const ultima = passo === etapas.length - 1;
  const respondidas = Object.keys(respostas).filter(id => respostas[id]?.trim()).length;

  const gravar = (enviar: boolean) => (props.modo === 'admin' ? salvarEntrevistaAdmin(props.lojaId, respostas) : salvarEntrevista(respostas, enviar));

  /** Trocar de etapa salva o rascunho: quem responde sozinho não perde nada
 * se fechar a aba no meio. */
  function irPara(novo: number) {
    setRetorno(null);
    setPasso(novo);
    if (!sujo || !editavel) return;
    iniciar(async () => {
      const r = await gravar(false);
      if (!r.ok) { setRetorno({ ok: false, texto: r.erro }); return; }
      setSujo(false);
      if (props.modo === 'loja') props.onSalvo?.(respostas, status);
    });
  }

  function salvar(enviar: boolean) {
    setRetorno(null);
    iniciar(async () => {
      const r = await gravar(enviar);
      if (!r.ok) { setRetorno({ ok: false, texto: r.erro }); return; }
      setSujo(false);
      const novo = enviar ? 'enviada' : status;
      setStatus(novo);
      setRetorno({ ok: true, texto: enviar ? 'Respostas enviadas! A base de conhecimento está sendo montada — os arquivos aparecem em alguns minutos.' : 'Respostas salvas.' });
      if (props.modo === 'loja') props.onSalvo?.(respostas, novo);
    });
  }

  return <section className="ws-card kb-entrevista">
    <div className="ws-card-header">
      <div>
        <h2>Respostas organizadas</h2>
        <p>{respondidas} de {total} respondidas{props.inicial.enviada_em && ` · enviada em ${dataHora(props.inicial.enviada_em)}`}{props.inicial.gerada_em && ` · base gerada em ${dataHora(props.inicial.gerada_em)}`}</p>
      </div>
      <span className={`ws-tag ${status === 'gerada' ? 'green' : ''}`}>{statusEntrevista[status]}</span>
    </div>

    <div className="kb-progresso" aria-hidden><span style={{ width: `${Math.round(respondidas / total * 100)}%` }}/></div>

    <nav className="kb-etapas" aria-label="Etapas da entrevista">
      {etapas.map((e, i) => {
        const feitas = e.perguntas.filter(p => respostas[p.id]?.trim()).length;
        return <button key={e.id} type="button" className={i === passo ? 'selected' : ''} aria-current={i === passo ? 'step' : undefined} onClick={() => irPara(i)}>
          <b>{i + 1}</b><span>{e.titulo}</span><small>{feitas}/{e.perguntas.length}</small>
        </button>;
      })}
    </nav>

    <form className="ws-form kb-perguntas" onSubmit={e => { e.preventDefault(); if (ultima) salvar(props.modo === 'loja'); else irPara(passo + 1); }}>
      <div><h3>{etapa.titulo}</h3><p className="ws-hint">{etapa.descricao}</p></div>
      {etapa.perguntas.map(p => {
        const valor = respostas[p.id] ?? '';
        const mudar = (v: string) => { setRespostas(prev => ({ ...prev, [p.id]: v })); setSujo(true); };
        return <label key={p.id}>
          <span>{p.pergunta}{obrigatorias.includes(p.id) && <em className="kb-obrigatoria"> *</em>}</span>
          {p.dica && <small>{p.dica}</small>}
          {p.curta
            ? <input value={valor} maxLength={4000} disabled={!editavel} onChange={e => mudar(e.target.value)}/>
            : <textarea rows={3} value={valor} maxLength={4000} disabled={!editavel} onChange={e => mudar(e.target.value)}/>}
        </label>;
      })}

      {retorno && <p className={retorno.ok ? 'adm-ok kb-ok' : 'ws-erro'} role={retorno.ok ? 'status' : 'alert'}>{retorno.texto}</p>}
      {!editavel && <p className="ws-hint">Só o dono ou o gestor respondem a entrevista.</p>}

      <div className="kb-acoes">
        <button type="button" className="ws-button secondary" disabled={passo === 0} onClick={() => irPara(passo - 1)}><ArrowLeft size={15}/> Anterior</button>
        {editavel && !ultima && <button type="button" className="ws-button secondary" disabled={salvando} onClick={() => salvar(false)}>{salvando ? <Loader2 size={15} className="ws-girando"/> : <Save size={15}/>} Salvar</button>}
        {ultima
          ? editavel && <button type="submit" className="ws-button" disabled={salvando}>{salvando ? <Loader2 size={15} className="ws-girando"/> : props.modo === 'loja' ? <Send size={15}/> : <Check size={15}/>} {props.modo === 'loja' ? (status === 'pendente' ? 'Enviar e montar a base' : 'Reenviar e atualizar a base') : 'Salvar respostas'}</button>
          : <button type="submit" className="ws-button">Próxima <ArrowRight size={15}/></button>}
      </div>
    </form>
  </section>;
}
