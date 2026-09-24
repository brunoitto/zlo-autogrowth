'use client';

import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from 'react';
import { CalendarClock, Check, Globe, Loader2, Mail, MessageCircle, MessageSquareText, PenLine, Plus, Search, Trash2, TrendingUp, Trophy, UserRound, Users, X } from 'lucide-react';
import { anotarLeadCrm, excluirLeadCrm, moverLeadCrm, notasLeadCrm, salvarLeadCrm } from '@/lib/acoes/crm';
import { ETAPAS, FAIXAS_ESTOQUE, formatarTelefone, hojeSP, linkWhatsapp, reais, type Etapa, type LeadCrm, type LeadCrmForm, type NotaCrm } from '@/lib/crm';
import { dataHora } from './formato';

const abertos = (l: LeadCrm) => l.etapa !== 'ganho' && l.etapa !== 'perdido';
const dataCurta = (dia: string) => new Date(`${dia}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });

const vazio: LeadCrmForm = { nome: '', empresa: '', email: '', telefone: '', estoque: '', etapa: 'novo', vendedor: '', proximo_contato: '', valor: '', motivo_perda: '' };
const paraForm = (l: LeadCrm, etapa?: Etapa): LeadCrmForm => ({
  nome: l.nome, empresa: l.empresa, email: l.email, telefone: formatarTelefone(l.telefone), estoque: l.estoque, etapa: etapa ?? l.etapa,
  vendedor: l.vendedor, proximo_contato: l.proximo_contato ?? '', valor: l.valor === null ? '' : String(l.valor).replace('.', ','), motivo_perda: l.motivo_perda,
});

/** Situação do follow-up para o selo do cartão. Lead fechado não cobra retorno. */
function followUp(l: LeadCrm, hoje: string) {
  if (!l.proximo_contato || !abertos(l)) return null;
  if (l.proximo_contato < hoje) return { classe: 'atrasado', texto: `Atrasado · ${dataCurta(l.proximo_contato)}` };
  if (l.proximo_contato === hoje) return { classe: 'hoje', texto: 'Retornar hoje' };
  return { classe: '', texto: `Retorno ${dataCurta(l.proximo_contato)}` };
}

type Ficha = { lead: LeadCrm | null; etapa?: Etapa };

export function Crm({ leads: iniciais, podeExcluir }: { leads: LeadCrm[]; podeExcluir: boolean }) {
  const [leads, setLeads] = useState(iniciais);
  const [servidor, setServidor] = useState(iniciais);
  // Toda gravação revalida a página e traz a lista nova do banco.
  if (servidor !== iniciais) { setServidor(iniciais); setLeads(iniciais); }
  const [busca, setBusca] = useState('');
  const [vendedor, setVendedor] = useState('');
  const [pendentes, setPendentes] = useState(false);
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [aviso, setAviso] = useState('');
  const [, iniciar] = useTransition();
  const hoje = hojeSP();

  const vendedores = useMemo(() => [...new Set(leads.map(l => l.vendedor).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [leads]);
  const visiveis = leads.filter(l => {
    const termo = busca.trim().toLowerCase();
    if (termo && ![l.nome, l.empresa, l.email, l.telefone, l.vendedor].some(v => v.toLowerCase().includes(termo))) return false;
    if (vendedor && (vendedor === '—' ? l.vendedor !== '' : l.vendedor !== vendedor)) return false;
    if (pendentes && !(abertos(l) && l.proximo_contato && l.proximo_contato <= hoje)) return false;
    return true;
  });

  const emAberto = leads.filter(abertos);
  const atrasados = emAberto.filter(l => l.proximo_contato && l.proximo_contato <= hoje).length;
  const ganhos = leads.filter(l => l.etapa === 'ganho');
  const stats = [
    { rotulo: 'Leads em aberto', valor: String(emAberto.length), nota: `${leads.filter(l => l.etapa === 'novo').length} ainda sem contato`, icon: Users },
    { rotulo: 'Em negociação', valor: reais(emAberto.reduce((n, l) => n + (l.valor ?? 0), 0)), nota: 'Soma do valor dos leads abertos', icon: TrendingUp },
    { rotulo: 'Follow-ups para hoje', valor: String(atrasados), nota: 'Atrasados ou marcados para hoje', icon: CalendarClock },
    { rotulo: 'Fechados', valor: String(ganhos.length), nota: `${reais(ganhos.reduce((n, l) => n + (l.valor ?? 0), 0))} em contratos`, icon: Trophy },
  ];

  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 5000); return () => clearTimeout(t); }, [aviso]);

  /** Perdido pede motivo: em vez de mover direto, abre a ficha já na etapa. */
  function mover(lead: LeadCrm, etapa: Etapa) {
    if (etapa === lead.etapa) return;
    if (etapa === 'perdido') { setFicha({ lead, etapa }); return; }
    const anterior = leads;
    setLeads(leads.map(l => l.id === lead.id ? { ...l, etapa } : l));
    iniciar(async () => {
      const r = await moverLeadCrm(lead.id, etapa);
      if (!r.ok) { setLeads(anterior); setAviso(r.erro); }
    });
  }

  return <>
    <section className="ws-stats">{stats.map(({ rotulo, valor, nota, icon: Icon }) => <article className="ws-stat" key={rotulo}><div><span>{rotulo}</span><Icon size={17}/></div><strong>{valor}</strong><p>{nota}</p></article>)}</section>

    <div className="ws-toolbar crm-toolbar">
      <label className="ws-search"><Search size={17}/><input placeholder="Buscar loja, contato, telefone ou vendedor…" value={busca} onChange={e => setBusca(e.target.value)} aria-label="Buscar leads"/></label>
      <div className="crm-filtros">
        <select aria-label="Filtrar por vendedor" value={vendedor} onChange={e => setVendedor(e.target.value)}>
          <option value="">Todos os vendedores</option>
          <option value="—">Sem vendedor</option>
          {vendedores.map(v => <option key={v}>{v}</option>)}
        </select>
        <button type="button" className={`crm-chip ${pendentes ? 'ativo' : ''}`} aria-pressed={pendentes} onClick={() => setPendentes(!pendentes)}><CalendarClock size={15}/> Follow-up pendente{atrasados > 0 && <b>{atrasados}</b>}</button>
        <button type="button" className="ws-button" onClick={() => setFicha({ lead: null })}><Plus size={16}/> Novo lead</button>
      </div>
    </div>

    {aviso && <p className="ws-erro" role="alert">{aviso}</p>}

    <div className="ws-board crm-board">{ETAPAS.map(etapa => {
      const daEtapa = visiveis.filter(l => l.etapa === etapa.id);
      return <section key={etapa.id} className="ws-column" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const lead = leads.find(l => l.id === e.dataTransfer.getData('text/plain')); if (lead) mover(lead, etapa.id); }}>
        <div className="ws-column-heading"><i style={{ background: etapa.cor }}/><h2>{etapa.rotulo}</h2><span>{daEtapa.length}</span></div>
        <p className="ws-column-value">{reais(daEtapa.reduce((n, l) => n + (l.valor ?? 0), 0))}</p>
        {daEtapa.map(l => {
          const retorno = followUp(l, hoje);
          return <article className="ws-lead crm-card" key={l.id} draggable onDragStart={e => e.dataTransfer.setData('text/plain', l.id)}>
            <button type="button" className="crm-card-abrir" onClick={() => setFicha({ lead: l })}>
              <span className="crm-card-loja">{l.empresa}</span>
              <span className="crm-card-nome">{l.nome}</span>
            </button>
            {l.valor !== null && <strong>{reais(l.valor)}</strong>}
            <div className="crm-card-meta">
              {retorno && <span className={`crm-selo ${retorno.classe}`}><CalendarClock size={13}/>{retorno.texto}</span>}
              {l.etapa === 'perdido' && l.motivo_perda && <span className="crm-selo">{l.motivo_perda}</span>}
              <span className="crm-selo neutro">{l.origem === 'formulario' ? <><Globe size={13}/> Site</> : <><PenLine size={13}/> Manual</>}</span>
              {l.notas > 0 && <span className="crm-selo neutro"><MessageSquareText size={13}/>{l.notas}</span>}
            </div>
            <div className="ws-lead-bottom">
              <span className="crm-vendedor"><UserRound size={13}/>{l.vendedor || 'Sem vendedor'}</span>
              <select aria-label={`Etapa de ${l.empresa}`} value={l.etapa} onChange={e => mover(l, e.target.value as Etapa)}>{ETAPAS.map(s => <option key={s.id} value={s.id}>{s.rotulo}</option>)}</select>
            </div>
          </article>;
        })}
        {etapa.id === 'novo' && <button className="ws-add-card" onClick={() => setFicha({ lead: null })}><Plus size={14}/> Adicionar lead</button>}
      </section>;
    })}</div>

    {ficha && <FichaLead key={ficha.lead?.id ?? 'novo'} ficha={ficha} vendedores={vendedores} podeExcluir={podeExcluir} fechar={() => setFicha(null)}/>}
  </>;
}

function FichaLead({ ficha, vendedores, podeExcluir, fechar }: {
  ficha: Ficha; vendedores: string[]; podeExcluir: boolean; fechar: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [lead, setLead] = useState(ficha.lead);
  const [form, setForm] = useState<LeadCrmForm>(ficha.lead ? paraForm(ficha.lead, ficha.etapa) : vazio);
  const [notas, setNotas] = useState<NotaCrm[] | null>(ficha.lead ? null : []);
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, iniciarSalvar] = useTransition();
  const [anotando, iniciarNota] = useTransition();
  const campo = <K extends keyof LeadCrmForm>(k: K) => (v: LeadCrmForm[K]) => setForm(prev => ({ ...prev, [k]: v }));

  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => {
    if (!lead) return;
    let vivo = true;
    notasLeadCrm(lead.id).then(n => { if (vivo) setNotas(n); });
    return () => { vivo = false; };
  }, [lead]);

  function salvar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    iniciarSalvar(async () => {
      const r = await salvarLeadCrm(lead?.id ?? null, form);
      if (!r.ok) { setErro(r.erro); return; }
      if (lead) { fechar(); return; }
      // Lead novo: a ficha continua aberta para já registrar a primeira nota.
      setLead({ id: r.id, nome: form.nome, empresa: form.empresa, email: form.email, telefone: form.telefone.replace(/\D/g, ''), estoque: form.estoque, etapa: form.etapa, vendedor: form.vendedor, proximo_contato: form.proximo_contato || null, valor: null, motivo_perda: '', origem: 'manual', criado_em: new Date().toISOString(), atualizado_em: new Date().toISOString(), notas: 0 });
    });
  }

  function anotar() {
    if (!lead || !nota.trim()) return;
    iniciarNota(async () => {
      const r = await anotarLeadCrm(lead.id, nota);
      if (!r.ok) { setErro(r.erro); return; }
      setNota('');
      setNotas(await notasLeadCrm(lead.id));
    });
  }

  function excluir() {
    if (!lead || !confirm(`Excluir o lead “${lead.empresa}” e todo o histórico? Não dá para desfazer.`)) return;
    iniciarSalvar(async () => {
      const r = await excluirLeadCrm(lead.id);
      if (!r.ok) { setErro(r.erro); return; }
      fechar();
    });
  }

  const digitos = form.telefone.replace(/\D/g, '');

  return <dialog ref={ref} className="ws-dialog crm-ficha" onClose={fechar} onClick={e => { if (e.target === e.currentTarget) ref.current?.close(); }} aria-labelledby="crm-ficha-titulo">
    <div className="ws-dialog-heading">
      <div><p className="ws-overline">{lead ? `${lead.origem === 'formulario' ? 'Veio pelo site' : 'Cadastrado à mão'} · ${dataHora(lead.criado_em)}` : 'Novo lead'}</p><h2 id="crm-ficha-titulo">{lead ? lead.empresa : 'Cadastrar lead'}</h2></div>
      <div className="crm-ficha-atalhos">
        {digitos.length >= 10 && <a className="ws-icon" href={linkWhatsapp(digitos)} target="_blank" rel="noreferrer" aria-label="Abrir conversa no WhatsApp"><MessageCircle size={18}/></a>}
        {form.email && <a className="ws-icon" href={`mailto:${form.email}`} aria-label="Enviar e-mail"><Mail size={18}/></a>}
        <button type="button" className="ws-icon" onClick={() => ref.current?.close()} aria-label="Fechar ficha"><X size={20}/></button>
      </div>
    </div>

    <div className="crm-ficha-corpo">
      <form className="ws-form" onSubmit={salvar}>
        <div className="ws-form-row">
          <label>Loja<input required minLength={2} maxLength={120} value={form.empresa} onChange={e => campo('empresa')(e.target.value)}/></label>
          <label>Contato<input required minLength={2} maxLength={120} value={form.nome} onChange={e => campo('nome')(e.target.value)}/></label>
        </div>
        <div className="ws-form-row">
          <label>WhatsApp<input required type="tel" inputMode="tel" placeholder="(11) 99999-9999" value={form.telefone} onChange={e => campo('telefone')(e.target.value)}/></label>
          <label>E-mail<input type="email" maxLength={254} value={form.email} onChange={e => campo('email')(e.target.value)}/></label>
        </div>
        <div className="ws-form-row">
          <label>Etapa<select value={form.etapa} onChange={e => campo('etapa')(e.target.value as Etapa)}>{ETAPAS.map(s => <option key={s.id} value={s.id}>{s.rotulo}</option>)}</select></label>
          <label>Vendedor<input list="crm-vendedores" maxLength={80} placeholder="Quem cuida deste lead" value={form.vendedor} onChange={e => campo('vendedor')(e.target.value)}/></label>
          <datalist id="crm-vendedores">{vendedores.map(v => <option key={v} value={v}/>)}</datalist>
        </div>
        {form.etapa === 'perdido' && <label>Motivo da perda<input autoFocus required maxLength={500} placeholder="Ex.: preço, já usa outro sistema, sem retorno" value={form.motivo_perda} onChange={e => campo('motivo_perda')(e.target.value)}/></label>}
        <div className="ws-form-row">
          <label>Próximo contato<input type="date" value={form.proximo_contato} onChange={e => campo('proximo_contato')(e.target.value)}/></label>
          <label>Valor estimado (R$ / mês)<input inputMode="decimal" placeholder="0,00" value={form.valor} onChange={e => campo('valor')(e.target.value)}/></label>
        </div>
        <label>Veículos em estoque<select value={form.estoque} onChange={e => campo('estoque')(e.target.value)}><option value="">Não informado</option>{FAIXAS_ESTOQUE.map(f => <option key={f}>{f}</option>)}</select></label>

        {erro && <p className="ws-erro" role="alert">{erro}</p>}
        <div className="ws-dialog-actions">
          {lead && podeExcluir && <button type="button" className="ws-button secondary crm-excluir" onClick={excluir} disabled={salvando}><Trash2 size={15}/> Excluir</button>}
          <button type="submit" className="ws-button" disabled={salvando}>{salvando ? <Loader2 size={16} className="ws-girando"/> : <Check size={16}/>} {lead ? 'Salvar alterações' : 'Cadastrar lead'}</button>
        </div>
      </form>

      <aside className="crm-historico" aria-label="Histórico do lead">
        <h3>Histórico</h3>
        {lead ? <>
          <div className="crm-nova-nota">
            <textarea rows={3} maxLength={4000} placeholder="Registrar ligação, conversa ou combinado…" value={nota} onChange={e => setNota(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) anotar(); }}/>
            <button type="button" className="ws-button secondary" onClick={anotar} disabled={anotando || !nota.trim()}>{anotando ? <Loader2 size={15} className="ws-girando"/> : <Plus size={15}/>} Adicionar nota</button>
          </div>
          {notas === null ? <p className="crm-vazio">Carregando…</p> : notas.length === 0 ? <p className="crm-vazio">Nenhuma nota ainda.</p> :
            <ol className="crm-linha">{notas.map(n => <li key={n.id} className={n.tipo}><p>{n.texto}</p><small>{n.autor || 'Sistema'} · {dataHora(n.criado_em)}</small></li>)}</ol>}
        </> : <p className="crm-vazio">Cadastre o lead para começar o histórico.</p>}
      </aside>
    </div>
  </dialog>;
}

