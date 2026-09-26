'use client';

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Check, CircleDollarSign, Loader2, PenLine, Plus, Repeat, Trash2, Undo2, Wallet, X } from 'lucide-react';
import { excluirLancamento, pagarLancamento, salvarLancamento } from '@/lib/acoes/financeiro';
import { CATEGORIAS, reaisCentavos, rotuloCategoria, type Lancamento, type LancamentoForm, type Natureza } from '@/lib/financeiro';

const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const dataCurta = (dia: string) => new Date(`${dia}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
const soma = (l: Lancamento[]) => l.reduce((n, x) => n + x.valor, 0);

type Filtro = 'todos' | 'entrada' | 'saida' | 'pendentes';
const FILTROS: Record<Filtro, string> = { todos: 'Todos', entrada: 'Entradas', saida: 'Saídas', pendentes: 'Em aberto' };

function situacao(l: Lancamento, hoje: string) {
  if (l.pago_em) return { classe: 'green', texto: `${l.natureza === 'entrada' ? 'Recebido' : 'Pago'} ${dataCurta(l.pago_em)}` };
  if (l.vencimento < hoje) return { classe: 'fin-atrasado', texto: 'Atrasado' };
  if (l.vencimento === hoje) return { classe: 'fin-hoje', texto: 'Vence hoje' };
  return { classe: '', texto: 'Em aberto' };
}

const vazio = (natureza: Natureza, mes: string): LancamentoForm => ({
  natureza, categoria: natureza === 'entrada' ? 'mensalidade' : 'ferramentas', loja_id: '', cliente: '', descricao: '',
  valor: '', vencimento: hojeSP().startsWith(mes) ? hojeSP() : `${mes}-10`, pago: false, pago_em: hojeSP(), meses: '1',
});

const paraForm = (l: Lancamento): LancamentoForm => ({
  natureza: l.natureza, categoria: l.categoria, loja_id: l.loja_id ?? '', cliente: l.cliente, descricao: l.descricao,
  valor: l.valor.toFixed(2).replace('.', ','), vencimento: l.vencimento, pago: !!l.pago_em, pago_em: l.pago_em ?? hojeSP(), meses: '1',
});

type Ficha = { lancamento: Lancamento | null; natureza: Natureza };

export function Financeiro({ lancamentos, lojas, mes }: { lancamentos: Lancamento[]; lojas: { id: string; nome: string }[]; mes: string }) {
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [aviso, setAviso] = useState('');
  const [processando, setProcessando] = useState<string | null>(null);
  const [, iniciar] = useTransition();
  const hoje = hojeSP();

  const doMes = lancamentos.filter(l => l.vencimento.startsWith(mes));
  const entradas = doMes.filter(l => l.natureza === 'entrada');
  const saidas = doMes.filter(l => l.natureza === 'saida');
  const atrasadas = lancamentos.filter(l => l.natureza === 'entrada' && !l.pago_em && l.vencimento < hoje);
  const anteriores = lancamentos.length - doMes.length;
  const recebido = soma(entradas.filter(l => l.pago_em));
  const pagoSaidas = soma(saidas.filter(l => l.pago_em));

  const stats = [
    { rotulo: 'Receita prevista', valor: reaisCentavos(soma(entradas)), nota: `Mensalidades: ${reaisCentavos(soma(entradas.filter(l => l.categoria === 'mensalidade')))}`, icon: CircleDollarSign },
    { rotulo: 'Recebido', valor: reaisCentavos(recebido), nota: `${entradas.filter(l => l.pago_em).length} de ${entradas.length} entradas quitadas`, icon: ArrowDownLeft },
    { rotulo: 'Em atraso', valor: reaisCentavos(soma(atrasadas)), nota: `${atrasadas.length} ${atrasadas.length === 1 ? 'entrada vencida' : 'entradas vencidas'}`, icon: AlertTriangle },
    { rotulo: 'Saídas', valor: reaisCentavos(soma(saidas)), nota: `Caixa do mês: ${reaisCentavos(recebido - pagoSaidas)}`, icon: ArrowUpRight },
  ];

  const visiveis = lancamentos.filter(l =>
    filtro === 'todos' ? true : filtro === 'pendentes' ? !l.pago_em : l.natureza === filtro);

  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 5000); return () => clearTimeout(t); }, [aviso]);

  function alternarPago(l: Lancamento) {
    setProcessando(l.id);
    iniciar(async () => {
      const r = await pagarLancamento(l.id, l.pago_em ? null : hoje);
      if (!r.ok) setAviso(r.erro);
      setProcessando(null);
    });
  }

  return <>
    <section className="ws-stats">{stats.map(({ rotulo, valor, nota, icon: Icon }) => <article className="ws-stat" key={rotulo}><div><span>{rotulo}</span><Icon size={17}/></div><strong>{valor}</strong><p>{nota}</p></article>)}</section>

    <section className="ws-card adm-secao">
      <div className="ws-card-header fin-cabecalho">
        <div><h2>Lançamentos</h2><p>{anteriores > 0 ? `Inclui ${anteriores} em aberto de meses anteriores.` : 'Entradas e saídas com vencimento no mês.'}</p></div>
        <div className="fin-acoes">
          <nav className="adm-filtros" aria-label="Filtrar lançamentos">{(Object.keys(FILTROS) as Filtro[]).map(f => <button type="button" key={f} className={filtro === f ? 'selected' : ''} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{FILTROS[f]}</button>)}</nav>
          <button type="button" className="ws-button secondary" onClick={() => setFicha({ lancamento: null, natureza: 'saida' })}><ArrowUpRight size={15}/> Nova saída</button>
          <button type="button" className="ws-button" onClick={() => setFicha({ lancamento: null, natureza: 'entrada' })}><Plus size={16}/> Nova entrada</button>
        </div>
      </div>

      {aviso && <p className="ws-erro" role="alert">{aviso}</p>}

      {visiveis.length === 0 ? <p className="ws-hint adm-vazio">Nenhum lançamento aqui. Use “Nova entrada” para registrar mensalidades e implementações.</p> :
        <div className="ws-table-wrap"><table className="ws-table fin-tabela">
          <thead><tr><th>Vencimento</th><th>Cliente / descrição</th><th>Categoria</th><th className="fin-valor">Valor</th><th>Situação</th><th aria-label="Ações"/></tr></thead>
          <tbody>{visiveis.map(l => {
            const s = situacao(l, hoje);
            return <tr key={l.id}>
              <td>{dataCurta(l.vencimento)}</td>
              <td className="fin-cliente"><strong>{l.loja_nome || l.cliente || '—'}</strong>{l.descricao && <small>{l.descricao}</small>}</td>
              <td><span className="fin-categoria">{l.serie_id && <Repeat size={12} aria-label="Recorrente"/>}{rotuloCategoria(l.natureza, l.categoria)}</span></td>
              <td className={`fin-valor ${l.natureza}`}>{l.natureza === 'saida' ? '− ' : ''}{reaisCentavos(l.valor)}</td>
              <td><span className={`ws-tag ${s.classe}`}>{s.texto}</span></td>
              <td className="fin-linha-acoes">
                <button type="button" className="ws-button secondary fin-mini" disabled={processando === l.id} onClick={() => alternarPago(l)}>
                  {processando === l.id ? <Loader2 size={14} className="ws-girando"/> : l.pago_em ? <Undo2 size={14}/> : <Check size={14}/>}
                  {l.pago_em ? 'Desfazer' : l.natureza === 'entrada' ? 'Recebido' : 'Pago'}
                </button>
                <button type="button" className="ws-icon" aria-label="Editar lançamento" onClick={() => setFicha({ lancamento: l, natureza: l.natureza })}><PenLine size={15}/></button>
              </td>
            </tr>;
          })}</tbody>
        </table></div>}
    </section>

    {ficha && <FichaLancamento key={ficha.lancamento?.id ?? ficha.natureza} ficha={ficha} lojas={lojas} mes={mes} fechar={() => setFicha(null)}/>}
  </>;
}

function FichaLancamento({ ficha, lojas, mes, fechar }: { ficha: Ficha; lojas: { id: string; nome: string }[]; mes: string; fechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const l = ficha.lancamento;
  const [form, setForm] = useState<LancamentoForm>(l ? paraForm(l) : vazio(ficha.natureza, mes));
  const [erro, setErro] = useState('');
  const [salvando, iniciar] = useTransition();
  const campo = <K extends keyof LancamentoForm>(k: K) => (v: LancamentoForm[K]) => setForm(prev => ({ ...prev, [k]: v }));
  const entrada = form.natureza === 'entrada';

  useEffect(() => { ref.current?.showModal(); }, []);

  function salvar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    iniciar(async () => {
      const r = await salvarLancamento(l?.id ?? null, form);
      if (!r.ok) { setErro(r.erro); return; }
      fechar();
    });
  }

  function excluir() {
    if (!l) return;
    let serie = false;
    if (l.serie_id) serie = confirm('Este lançamento faz parte de uma recorrência.\n\nOK: excluir este e os próximos meses ainda não pagos.\nCancelar: escolher excluir só este.');
    if (!serie && !confirm('Excluir este lançamento? Não dá para desfazer.')) return;
    iniciar(async () => {
      const r = await excluirLancamento(l.id, serie);
      if (!r.ok) { setErro(r.erro); return; }
      fechar();
    });
  }

  return <dialog ref={ref} className="ws-dialog fin-ficha" onClose={fechar} onClick={e => { if (e.target === e.currentTarget) ref.current?.close(); }} aria-labelledby="fin-ficha-titulo">
    <div className="ws-dialog-heading">
      <div><p className="ws-overline">{l ? `Criado por ${l.autor || '—'}` : 'Financeiro'}</p><h2 id="fin-ficha-titulo">{l ? 'Editar lançamento' : entrada ? 'Nova entrada' : 'Nova saída'}</h2></div>
      <button type="button" className="ws-icon" onClick={() => ref.current?.close()} aria-label="Fechar"><X size={20}/></button>
    </div>

    <form className="ws-form" onSubmit={salvar}>
      <div className="adm-filtros fin-natureza" role="radiogroup" aria-label="Tipo">
        {(['entrada', 'saida'] as const).map(n => <button type="button" role="radio" aria-checked={form.natureza === n} key={n} className={form.natureza === n ? 'selected' : ''}
          onClick={() => setForm(prev => ({ ...prev, natureza: n, categoria: n === 'entrada' ? 'mensalidade' : 'ferramentas' }))}>{n === 'entrada' ? 'Entrada' : 'Saída'}</button>)}
      </div>

      <div className="ws-form-row">
        <label>Categoria<select value={form.categoria} onChange={e => campo('categoria')(e.target.value)}>{Object.entries(CATEGORIAS[form.natureza]).map(([id, rotulo]) => <option key={id} value={id}>{rotulo}</option>)}</select></label>
        <label>Valor (R$)<input required inputMode="decimal" placeholder="0,00" value={form.valor} onChange={e => campo('valor')(e.target.value)}/></label>
      </div>

      <div className="ws-form-row">
        <label>{entrada ? 'Loja cliente' : 'Loja relacionada'}<select value={form.loja_id} onChange={e => campo('loja_id')(e.target.value)}>
          <option value="">{entrada ? 'Outro (digitar nome)' : 'Nenhuma'}</option>
          {lojas.map(j => <option key={j.id} value={j.id}>{j.nome}</option>)}
        </select></label>
        {!form.loja_id && <label>{entrada ? 'Quem paga' : 'Fornecedor'}<input maxLength={120} placeholder={entrada ? 'Nome do cliente' : 'Ex.: Vercel, contador'} value={form.cliente} onChange={e => campo('cliente')(e.target.value)}/></label>}
      </div>

      <label>Descrição<input maxLength={300} placeholder={entrada ? 'Ex.: Plano Growth, implementação do agente' : 'Ex.: assinatura mensal'} value={form.descricao} onChange={e => campo('descricao')(e.target.value)}/></label>

      <div className="ws-form-row">
        <label>Vencimento<input required type="date" value={form.vencimento} onChange={e => campo('vencimento')(e.target.value)}/></label>
        {!l && <label>Repetir por (meses)<input type="number" min={1} max={36} value={form.meses} onChange={e => campo('meses')(e.target.value)}/></label>}
      </div>
      {!l && Number(form.meses) > 1 && <p className="ws-hint">Cria {form.meses} lançamentos mensais a partir do vencimento. Cada mês é pago e editado separadamente.</p>}

      <div className="ws-form-row fin-pago">
        <label className="fin-check"><input type="checkbox" checked={form.pago} onChange={e => campo('pago')(e.target.checked)}/> {entrada ? 'Já recebido' : 'Já pago'}</label>
        {form.pago && <label>Data do pagamento<input required type="date" value={form.pago_em} onChange={e => campo('pago_em')(e.target.value)}/></label>}
      </div>

      {erro && <p className="ws-erro" role="alert">{erro}</p>}
      <div className="ws-dialog-actions">
        {l && <button type="button" className="ws-button secondary crm-excluir" onClick={excluir} disabled={salvando}><Trash2 size={15}/> Excluir</button>}
        <button type="submit" className="ws-button" disabled={salvando}>{salvando ? <Loader2 size={16} className="ws-girando"/> : <Wallet size={16}/>} {l ? 'Salvar alterações' : 'Adicionar'}</button>
      </div>
    </form>
  </dialog>;
}
