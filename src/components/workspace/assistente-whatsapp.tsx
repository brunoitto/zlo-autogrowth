'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Check, Loader2, MessageCircle, Plus, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { adicionarNumeroAssistente, alterarPermissaoAssistente, removerNumeroAssistente } from '@/lib/acoes/assistente';
import type { AssistantNumber, Conexao } from './data';

const formatarNumero = (numero: string) => {
  const d = numero.replace(/\D/g, '');
  if (d.length < 12) return numero;
  return `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, -4)}-${d.slice(-4)}`;
};

const exemplos = [
  'Quantos carros tenho disponíveis?',
  'Cadastra um Corolla XEi 2020 prata, 85 mil km, R$ 98.900',
  'Baixa o preço do Civic para 105 mil',
  'Marca o HB20 placa ABC1D23 como vendido',
  'Quais clientes estão em negociação?',
  'Como foi o movimento de leads essa semana?',
];

export function AssistenteWhatsapp({ numeros: iniciais, conexao, podeGerenciar, onToast }: {
  numeros: AssistantNumber[]; conexao: Conexao; podeGerenciar: boolean; onToast: (texto: string) => void;
}) {
  const [numeros, setNumeros] = useState(iniciais);
  const [erro, setErro] = useState('');
  const [salvando, iniciar] = useTransition();
  const conectado = conexao.status === 'conectado';

  function adicionar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const campos = new FormData(form);
    setErro('');
    iniciar(async () => {
      const r = await adicionarNumeroAssistente(String(campos.get('nome') ?? ''), String(campos.get('telefone') ?? ''), campos.get('permissao') === 'alterar');
      if (!r.ok) { setErro(r.erro); return; }
      setNumeros(prev => [...prev, r.numero]);
      form.reset();
      onToast(`${r.numero.name} já pode conversar com a assistente.`);
    });
  }

  function alterarPermissao(n: AssistantNumber, canEdit: boolean) {
    const anterior = numeros;
    setNumeros(prev => prev.map(x => (x.id === n.id ? { ...x, canEdit } : x)));
    iniciar(async () => {
      const r = await alterarPermissaoAssistente(n.id, canEdit);
      if (!r.ok) { setNumeros(anterior); onToast(r.erro); }
      else onToast(canEdit ? `${n.name} agora pode consultar e alterar dados.` : `${n.name} agora só consulta.`);
    });
  }

  function remover(n: AssistantNumber) {
    if (!confirm(`Remover o acesso de “${n.name}” à assistente?`)) return;
    const anterior = numeros;
    setNumeros(prev => prev.filter(x => x.id !== n.id));
    iniciar(async () => {
      const r = await removerNumeroAssistente(n.id);
      if (!r.ok) { setNumeros(anterior); onToast(r.erro); }
      else onToast('Acesso removido.');
    });
  }

  return <>
    <div className="ws-info">
      <Smartphone size={18}/>
      <p>
        Cadastre o seu celular e o de quem é de confiança. Quando um desses números mandar mensagem para o WhatsApp da loja
        {conectado && conexao.numero ? <> (<strong>{formatarNumero(conexao.numero)}</strong>)</> : ''}, quem responde é a Assistente ZLO, e não o agente de atendimento.
        {!conectado && ' Conecte o WhatsApp da loja em Conexões para começar.'}
      </p>
    </div>

    <div className="ws-config-grid">
      <form className="ws-card ws-form" onSubmit={adicionar}>
        <div className="ws-form-heading">
          <span className="ws-tile-icon"><Plus size={24}/></span>
          <div><h2>Liberar um número</h2><p>Você, o gerente ou outra pessoa da equipe.</p></div>
        </div>
        <div className="ws-form-row">
          <label>Nome<input name="nome" required minLength={2} maxLength={80} placeholder="Ex.: Carlos (gerente)" disabled={!podeGerenciar}/></label>
          <label>WhatsApp<input name="telefone" required inputMode="tel" placeholder="(11) 99999-0101" disabled={!podeGerenciar}/></label>
        </div>
        <label>Permissão
          <select name="permissao" defaultValue="consultar" disabled={!podeGerenciar}>
            <option value="consultar">Só consulta: estoque, clientes e números da loja</option>
            <option value="alterar">Consulta e alterações: também cadastra e altera veículos e clientes</option>
          </select>
        </label>
        {erro && <p className="ws-erro" role="alert">{erro}</p>}
        {podeGerenciar
          ? <button type="submit" className="ws-button" disabled={salvando}>{salvando ? <Loader2 size={16} className="ws-girando"/> : <Check size={16}/>} Liberar número</button>
          : <p className="ws-hint">Só o dono ou o gestor da loja podem liberar números.</p>}
        <div className="ws-info"><ShieldCheck size={18}/><p>A assistente sempre confirma com você antes de gravar qualquer alteração. Pelo WhatsApp não é possível apagar veículos.</p></div>
      </form>

      <section className="ws-card ws-aw-exemplos">
        <div className="ws-card-header"><div><h2>O que pedir</h2><p>Escreva como falaria com uma pessoa.</p></div></div>
        <ul>{exemplos.map(t => <li key={t}><MessageCircle size={15}/>{t}</li>)}</ul>
      </section>
    </div>

    <section className="ws-card">
      <div className="ws-card-header"><div><h2>Números liberados</h2><p>{numeros.length ? `${numeros.length} ${numeros.length === 1 ? 'número tem' : 'números têm'} acesso à assistente.` : 'Nenhum número liberado ainda.'}</p></div></div>
      {numeros.length > 0 && <div className="ws-table-wrap"><table className="ws-table">
        <thead><tr><th>Pessoa</th><th>WhatsApp</th><th>Permissão</th><th><span className="ws-sr">Ações</span></th></tr></thead>
        <tbody>{numeros.map(n => <tr key={n.id}>
          <td><span className="ws-person"><span className="ws-avatar">{n.name.split(' ').slice(0, 2).map(p => p[0]).join('')}</span>{n.name}</span></td>
          <td>{formatarNumero(n.phone)}</td>
          <td><select className="ws-aw-permissao" aria-label={`Permissão de ${n.name}`} value={n.canEdit ? 'alterar' : 'consultar'} disabled={!podeGerenciar} onChange={e => alterarPermissao(n, e.target.value === 'alterar')}>
            <option value="consultar">Só consulta</option>
            <option value="alterar">Consulta e alterações</option>
          </select></td>
          <td>{podeGerenciar && <button type="button" className="ws-icon" aria-label={`Remover ${n.name}`} onClick={() => remover(n)}><Trash2 size={16}/></button>}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </>;
}
