'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Bot, Check, Loader2, Lock, Plus, ShieldCheck, Store, Trash2, Unlock } from 'lucide-react';
import { definirLoja, excluirModelo, salvarAgenteAdmin, salvarModelo, type AgenteForm } from '@/lib/acoes/admin';
import type { Resultado } from '@/lib/acoes/workspace';
import type { AgenteAdmin, ModeloIA } from '@/lib/admin';
import { catalogoModelos } from '@/lib/modelos';

/** Envia, mostra o retorno ao lado do botão e mantém o botão travado enquanto
 * a action roda — um duplo clique não dispara duas gravações. */
function useEnvio() {
  const [pendente, iniciar] = useTransition();
  const [retorno, setRetorno] = useState<{ ok: boolean; texto: string } | null>(null);
  const enviar = (acao: () => Promise<Resultado>, sucesso: string, aoSalvar?: () => void) => iniciar(async () => {
    const r = await acao();
    setRetorno(r.ok ? { ok: true, texto: sucesso } : { ok: false, texto: r.erro });
    if (r.ok) aoSalvar?.();
  });
  return { pendente, retorno, enviar };
}

function Rodape({ pendente, retorno, rotulo }: { pendente: boolean; retorno: { ok: boolean; texto: string } | null; rotulo: string }) {
  return <div className="adm-rodape">
    <button type="submit" className="ws-button" disabled={pendente}>{pendente ? <Loader2 size={16} className="ws-girando"/> : <Check size={16}/>} {rotulo}</button>
    {retorno && <p className={retorno.ok ? 'adm-ok' : 'ws-erro'} role={retorno.ok ? 'status' : 'alert'}>{retorno.texto}</p>}
  </div>;
}

const opcoesModelo = (modelos: ModeloIA[], atual: string) =>
  modelos.filter(m => m.ativo || m.id === atual).map(m => <option key={m.id} value={m.id}>{m.nome} — US$ {m.preco_entrada} / {m.preco_saida} por mi</option>);

export function FormAgente({ lojaId, inicial, modelos, lojaAtiva, whatsappConectado }: {
  lojaId: string; inicial: AgenteAdmin; modelos: ModeloIA[]; lojaAtiva: boolean; whatsappConectado: boolean;
}) {
  const [a, setA] = useState<AgenteForm>({
    nome: inicial.nome, loja_nome: inicial.loja_nome, tom: inicial.tom, instrucoes: inicial.instrucoes,
    saudacao: inicial.saudacao, transferencia: inicial.transferencia, horarios: inicial.horarios,
    liberado: inicial.liberado, ativo: inicial.ativo, modelo: inicial.model, temperatura: inicial.temperature, limite_mensal_usd: inicial.limite_mensal_usd,
  });
  const { pendente, retorno, enviar } = useEnvio();
  const campo = <K extends keyof AgenteForm>(k: K) => (v: AgenteForm[K]) => setA(prev => ({ ...prev, [k]: v }));

  function submeter(e: FormEvent) {
    e.preventDefault();
    enviar(() => salvarAgenteAdmin(lojaId, a), 'Agente salvo.');
  }

  return <form className="ws-card ws-form" onSubmit={submeter}>
    <div className="ws-form-heading"><span className="ws-tile-icon"><Bot size={24}/></span><div><h2>Agente de atendimento</h2><p>A ZLO libera, escolhe o modelo e pode ajustar o perfil do agente desta loja.</p></div></div>

    <div className="adm-chaves">
      <label className="adm-chave">
        <input type="checkbox" checked={a.liberado} onChange={e => setA(prev => ({ ...prev, liberado: e.target.checked, ativo: e.target.checked && prev.ativo }))}/>
        <span>{a.liberado ? <Unlock size={16}/> : <Lock size={16}/>}<b>Liberado para a loja</b><small>Sem liberação, o lojista não consegue ativar o agente e o webhook não responde.</small></span>
      </label>
      <label className={`adm-chave ${!a.liberado || !lojaAtiva ? 'is-off' : ''}`}>
        <input type="checkbox" checked={a.ativo} disabled={!a.liberado || !lojaAtiva} onChange={e => campo('ativo')(e.target.checked)}/>
        <span><Bot size={16}/><b>Agente ativo</b><small>{!lojaAtiva ? 'Loja suspensa: reative a loja primeiro.' : !whatsappConectado ? 'O WhatsApp da loja ainda não está conectado.' : 'Responde os clientes no WhatsApp da loja.'}</small></span>
      </label>
    </div>

    <div className="ws-form-row">
      <label>Modelo de IA<select value={a.modelo} onChange={e => campo('modelo')(e.target.value)}>{opcoesModelo(modelos, a.modelo)}</select></label>
      <label>Temperatura<input type="number" min={0} max={2} step="0.05" required value={a.temperatura} onChange={e => campo('temperatura')(Number(e.target.value))}/></label>
    </div>
    <div className="ws-form-row">
      <label>Limite mensal de gasto (US$)<input type="number" min={0} step="0.01" placeholder="Sem limite" value={a.limite_mensal_usd ?? ''} onChange={e => campo('limite_mensal_usd')(e.target.value === '' ? null : Number(e.target.value))}/></label>
      <label>Provedor<input value={inicial.provider === 'openai' ? 'OpenAI' : inicial.provider} readOnly/></label>
    </div>
    <div className="ws-form-row">
      <label>Nome do agente<input required minLength={2} maxLength={80} value={a.nome} onChange={e => campo('nome')(e.target.value)}/></label>
      <label>Nome da loja<input maxLength={120} value={a.loja_nome} onChange={e => campo('loja_nome')(e.target.value)}/></label>
    </div>
    <div className="ws-form-row">
      <label>Tom de voz<input maxLength={80} value={a.tom} onChange={e => campo('tom')(e.target.value)}/></label>
      <label>Horário de atendimento<input maxLength={120} value={a.horarios} onChange={e => campo('horarios')(e.target.value)}/></label>
    </div>
    <label>Mensagem de boas-vindas<textarea rows={3} maxLength={2000} value={a.saudacao} onChange={e => campo('saudacao')(e.target.value)}/></label>
    <label>Instruções e objetivo<textarea rows={7} maxLength={8000} value={a.instrucoes} onChange={e => campo('instrucoes')(e.target.value)}/></label>
    <label>Quando transferir para uma pessoa<textarea rows={3} maxLength={2000} value={a.transferencia} onChange={e => campo('transferencia')(e.target.value)}/></label>
    <div className="ws-info"><ShieldCheck size={18}/><p>O perfil, as instruções, o modelo e o limite são configurados somente aqui. No workspace, o lojista pode apenas ativar ou desativar o agente liberado.</p></div>
    <Rodape pendente={pendente} retorno={retorno} rotulo="Salvar agente"/>
  </form>;
}

export function FormLoja({ lojaId, ativa, observacoes, modeloAssistente, modelos }: {
  lojaId: string; ativa: boolean; observacoes: string; modeloAssistente: string; modelos: ModeloIA[];
}) {
  const [estado, setEstado] = useState({ ativa, observacoes, modelo: modeloAssistente });
  const { pendente, retorno, enviar } = useEnvio();

  function submeter(e: FormEvent) {
    e.preventDefault();
    if (ativa && !estado.ativa && !confirm('Suspender esta loja? O agente de atendimento dela será desligado.')) return;
    enviar(() => definirLoja(lojaId, estado.ativa, estado.observacoes, estado.modelo), 'Loja atualizada.');
  }

  return <form className="ws-card ws-form" onSubmit={submeter}>
    <div className="ws-form-heading"><span className="ws-tile-icon"><Store size={22}/></span><div><h2>Conta do cliente</h2><p>Status comercial e Assistente ZLO.</p></div></div>
    <label className="adm-chave">
      <input type="checkbox" checked={estado.ativa} onChange={e => setEstado({ ...estado, ativa: e.target.checked })}/>
      <span><Store size={16}/><b>{estado.ativa ? 'Cliente ativo' : 'Cliente suspenso'}</b><small>Suspender desliga o agente de atendimento.</small></span>
    </label>
    <label>Modelo do Assistente ZLO<select value={estado.modelo} onChange={e => setEstado({ ...estado, modelo: e.target.value })}>{opcoesModelo(modelos, estado.modelo)}</select></label>
    <label>Observações internas<textarea rows={4} maxLength={4000} placeholder="Visível só para administradores." value={estado.observacoes} onChange={e => setEstado({ ...estado, observacoes: e.target.value })}/></label>
    <Rodape pendente={pendente} retorno={retorno} rotulo="Salvar conta"/>
  </form>;
}

export function FormModelo({ modelo, podeExcluir = false }: { modelo?: ModeloIA; podeExcluir?: boolean }) {
  const [m, setM] = useState({ id: modelo?.id ?? '', nome: modelo?.nome ?? '', entrada: modelo?.preco_entrada ?? 0, saida: modelo?.preco_saida ?? 0, ativo: modelo?.ativo ?? true });
  const { pendente, retorno, enviar } = useEnvio();

  function submeter(e: FormEvent) {
    e.preventDefault();
    enviar(() => salvarModelo(m.id, m.nome, m.entrada, m.saida, m.ativo), modelo ? 'Preço atualizado.' : 'Modelo adicionado.',
      modelo ? undefined : () => setM({ id: '', nome: '', entrada: 0, saida: 0, ativo: true }));
  }

  function remover() {
    if (!modelo || !confirm(`Remover o modelo “${modelo.nome}”? O histórico de gasto continua registrado.`)) return;
    enviar(() => excluirModelo(modelo.id), 'Modelo removido.');
  }

  function preencher(id: string) {
    const c = catalogoModelos.find(c => c.id === id);
    if (c) setM({ ...m, id: c.id, nome: c.nome, entrada: c.entrada, saida: c.saida });
  }

  return <form className={`adm-modelo ${modelo ? '' : 'novo'}`} onSubmit={submeter}>
    {!modelo && <label><span>Pré-lista</span><select value="" onChange={e => preencher(e.target.value)}>
      <option value="">Escolher modelo…</option>
      {catalogoModelos.map(c => <option key={c.id} value={c.id}>{c.nome} — US$ {c.entrada} / {c.saida}</option>)}
    </select></label>}
    <label><span>ID do modelo</span><input required value={m.id} readOnly={Boolean(modelo)} placeholder="openai/gpt-5.4-mini" onChange={e => setM({ ...m, id: e.target.value })}/></label>
    <label><span>Nome</span><input required value={m.nome} onChange={e => setM({ ...m, nome: e.target.value })}/></label>
    <label><span>Entrada US$/mi</span><input type="number" min={0} step="0.0001" required value={m.entrada} onChange={e => setM({ ...m, entrada: Number(e.target.value) })}/></label>
    <label><span>Saída US$/mi</span><input type="number" min={0} step="0.0001" required value={m.saida} onChange={e => setM({ ...m, saida: Number(e.target.value) })}/></label>
    <label className="adm-inline"><input type="checkbox" checked={m.ativo} onChange={e => setM({ ...m, ativo: e.target.checked })}/> Disponível</label>
    <button type="submit" className={`ws-button ${modelo ? 'secondary' : ''}`} disabled={pendente}>{pendente ? <Loader2 size={15} className="ws-girando"/> : modelo ? <Check size={15}/> : <Plus size={15}/>} {modelo ? 'Salvar' : 'Adicionar'}</button>
    {modelo && podeExcluir && <button type="button" className="ws-icon adm-remover" aria-label={`Remover ${modelo.nome}`} title="Remover modelo" disabled={pendente} onClick={remover}><Trash2 size={16}/></button>}
    {retorno && <p className={retorno.ok ? 'adm-ok' : 'ws-erro'} role={retorno.ok ? 'status' : 'alert'}>{retorno.texto}</p>}
  </form>;
}
