'use client';

import { useEffect, useRef, useState } from 'react';
import { Atendimento, WhatsappIcon } from '@/components/workspace/atendimento';
import type { Contact } from '@/components/workspace/data';
import { adicionarAtendenteAdmin, removerAtendenteAdmin, atribuirResponsavelAdmin, salvarPerfilAtendimentoAdmin, carregarAtendimentoAdmin, conectarWhatsappComercial, responderAtendimentoAdmin } from '@/lib/acoes/atendimento-admin';
import { ResponsavelSelect } from '@/components/workspace/responsavel-select';
import { Users, X } from 'lucide-react';
import { ETAPAS, FAIXAS_ESTOQUE, reais, type Etapa } from '@/lib/crm';

type Dados = Awaited<ReturnType<typeof carregarAtendimentoAdmin>>;
export function AtendimentoAdmin({ usuario, podeConectar }: { usuario: string; podeConectar: boolean }) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState('');
  const [editando, setEditando] = useState<Contact | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [equipeAberta, setEquipeAberta] = useState(false);
  const equipeDialogo = useRef<HTMLDialogElement>(null);
  const [qr, setQr] = useState('');
  const [qrGerado, setQrGerado] = useState(0);
  const [qrExpirado, setQrExpirado] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const revisao = useRef(0);
  async function atualizar() {
    const versao = ++revisao.current;
    const novo = await carregarAtendimentoAdmin();
    if (versao === revisao.current) { setDados(novo); if (novo.connected) setQr(''); }
  }
  useEffect(() => {
    let ativo = true;
    const controle = revisao;
    let timer: ReturnType<typeof setTimeout>;
    async function carregar() {
      const versao = ++revisao.current;
      try {
        const novo = await carregarAtendimentoAdmin();
        if (ativo && versao === revisao.current) { setDados(novo); if (novo.connected) setQr(''); }
      } catch (e) { if (ativo) setErro(e instanceof Error ? e.message : 'Não foi possível atualizar as conversas.'); }
      finally { if (ativo) timer = setTimeout(carregar, 10000); }
    }
    void carregar();
    return () => { ativo = false; clearTimeout(timer); ++controle.current; };
  }, []);
  useEffect(() => { if (equipeAberta) equipeDialogo.current?.showModal(); }, [equipeAberta]);
  useEffect(() => { if (editando) dialogo.current?.showModal(); }, [editando]);
  useEffect(() => { if (!qrGerado) return; const timer = setTimeout(() => setQrExpirado(true), 45000); return () => clearTimeout(timer); }, [qrGerado]);
  async function conectar() {
    setErro(''); setOcupado(true);
    try { const estado = await conectarWhatsappComercial(); setQr(estado.qr); setQrGerado(Date.now()); setQrExpirado(false); if (estado.connected) await atualizar(); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível conectar.'); }
    finally { setOcupado(false); }
  }
  const leadEditando = dados?.leads.find(l => l.id === editando?.id);
  return <>
    <div className="in-comercial-toolbar">{podeConectar && <button type="button" className="ws-button secondary" onClick={() => setEquipeAberta(true)}><Users size={16}/>Equipe de atendimento</button>}<span className={`ws-tag ${dados?.connected ? 'green' : ''}`}><WhatsappIcon size={14}/>{dados?.connected ? 'WhatsApp comercial conectado' : 'WhatsApp comercial da ZLO'}</span>{podeConectar && !dados?.connected && <button className="ws-button secondary" disabled={ocupado} onClick={conectar}>{ocupado ? 'Conectando…' : qr ? 'Gerar novo QR Code' : 'Conectar WhatsApp'}</button>}</div>
    {erro && <p role="alert" className="ws-erro">{erro} <button className="ws-text-link" onClick={() => { setErro(''); void atualizar().catch(e => setErro(e instanceof Error ? e.message : 'Não foi possível atualizar.')); }}>Tentar novamente</button></p>}
    {qr && <div className="in-comercial-qr"><div>{/* QR retornado pela Evolution, sem otimização de imagem. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} width={220} height={220} alt="QR Code para conectar o WhatsApp comercial da ZLO" style={{ opacity: qrExpirado ? .2 : 1 }}/></div><div><h2>{qrExpirado ? 'Gere um novo QR Code' : 'Conecte o número comercial da ZLO'}</h2><p>No WhatsApp, abra Aparelhos conectados e escaneie o código.</p><p>Use o número que recebe os interessados no sistema e nos serviços da ZLO.</p><button className="ws-text-link" onClick={() => setQr('')}>Fechar QR Code</button></div></div>}
    {dados ? <Atendimento {...dados} responsaveis={dados.responsaveis.map(p => p.nome)} onManageTeam={podeConectar ? () => setEquipeAberta(true) : undefined} onAssign={async (id, nome) => {
      await atribuirResponsavelAdmin(id, nome);
      ++revisao.current;
      setDados(prev => prev ? { ...prev, contacts: prev.contacts.map(c => c.id === id ? { ...c, owner: nome } : c), leads: prev.leads.map(l => l.id === id ? { ...l, vendedor: nome } : l) } : prev);
    }} commercial agentEnabled={false} usuario={usuario} onEdit={setEditando} onConnect={podeConectar ? () => { void conectar(); } : undefined} connectionHref="/admin/atendimento" onSend={async (id, texto) => { await responderAtendimentoAdmin(id, texto); await atualizar().catch(() => setErro('Mensagem enviada. Não foi possível atualizar o histórico agora.')); }} onToggleIa={() => {}} renderDetails={contato => {
      const lead = dados.leads.find(l => l.id === contato.id);
      if (!lead) return null;
      const respostas = lead.qualificacao && typeof lead.qualificacao === 'object' && !Array.isArray(lead.qualificacao) ? Object.entries(lead.qualificacao) : [];
      return <><section className="in-perfil-card"><h3>Sobre o contato</h3><dl><div><dt>Empresa / loja</dt><dd>{lead.empresa}</dd></div><div><dt>E-mail principal</dt><dd>{lead.email ? <a href={`mailto:${lead.email}`}>{lead.email}</a> : 'Não informado'}</dd></div><div><dt>Telefone</dt><dd>{contato.phone}</dd></div><div><dt>Responsável comercial</dt><dd>{lead.vendedor || 'Não atribuído'}</dd></div><div><dt>Contato cadastrado em</dt><dd>{new Date(lead.criado_em).toLocaleDateString('pt-BR')}</dd></div></dl><button className="ws-button secondary" onClick={() => setEditando(contato)}>Editar perfil</button></section><section className="in-perfil-card"><h3>Oportunidade comercial</h3><dl><div><dt>Etapa</dt><dd>{contato.stage}</dd></div><div><dt>Estoque da loja</dt><dd>{lead.estoque || 'Não informado'}</dd></div><div><dt>Valor da proposta</dt><dd>{lead.valor == null ? 'Não informado' : reais(Number(lead.valor))}</dd></div><div><dt>Próximo contato</dt><dd>{lead.proximo_contato ? new Date(`${lead.proximo_contato}T12:00:00`).toLocaleDateString('pt-BR') : 'Não agendado'}</dd></div></dl></section><section className="in-perfil-card"><h3>Respostas do lead</h3>{respostas.length ? <dl>{respostas.map(([pergunta, resposta]) => <div key={pergunta}><dt>{pergunta}</dt><dd>{typeof resposta === 'string' ? resposta : JSON.stringify(resposta)}</dd></div>)}</dl> : <p className="in-notas">Nenhuma resposta de qualificação registrada.</p>}</section></>;
    }}/> : !erro && <p role="status" className="in-vazio">Carregando conversas…</p>}
    {equipeAberta && <dialog className="ws-dialog" ref={equipeDialogo} onCancel={() => setEquipeAberta(false)}><div className="ws-dialog-heading"><h2>Equipe de atendimento ZLO</h2><button type="button" className="ws-icon" aria-label="Fechar equipe" onClick={() => setEquipeAberta(false)}><X size={18}/></button></div><form className="ws-form" onSubmit={async e => {
      e.preventDefault(); const form = e.currentTarget; const nome = String(new FormData(form).get('nome') ?? ''); setOcupado(true); setErro('');
      try { await adicionarAtendenteAdmin(nome); await atualizar(); form.reset(); }
      catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível cadastrar.'); }
      finally { setOcupado(false); }
    }}><p className="in-notas">Cadastre os nomes que poderão ser selecionados como responsáveis pelas conversas comerciais.</p><label>Nome do atendente<input name="nome" required minLength={2} maxLength={80} placeholder="Ex.: Bruno Ito"/></label><button className="ws-button" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Adicionar atendente'}</button>{erro && <p className="ws-erro" role="alert">{erro}</p>}<ul className="in-equipe-lista">{dados?.responsaveis.map(p => <li key={p.id}><span>{p.nome}</span><button className="ws-text-link" type="button" disabled={ocupado} onClick={async () => {
      if (!confirm(`Remover ${p.nome} da lista de atendimento? As mensagens anteriores serão preservadas.`)) return;
      setOcupado(true); setErro('');
      try { await removerAtendenteAdmin(p.id); await atualizar(); }
      catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível remover.'); }
      finally { setOcupado(false); }
    }}>Remover</button></li>)}</ul></form></dialog>}
    {leadEditando && <dialog className="ws-dialog" ref={dialogo} onCancel={() => setEditando(null)}><form className="ws-form" onSubmit={async e => {
      e.preventDefault(); const form = new FormData(e.currentTarget); setOcupado(true); setErro('');
      try {
        const resultado = await salvarPerfilAtendimentoAdmin(leadEditando.id, { nome: String(form.get('nome')), empresa: String(form.get('empresa')), email: String(form.get('email')), telefone: leadEditando.telefone, estoque: String(form.get('estoque')), etapa: String(form.get('etapa')) as Etapa, vendedor: String(form.get('vendedor')), proximo_contato: String(form.get('proximo')), valor: String(form.get('valor')), motivo_perda: String(form.get('motivo')) });
        if (!resultado.ok) throw new Error(resultado.erro);
        setEditando(null); await atualizar();
      } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); }
      finally { setOcupado(false); }
    }}><h2>Perfil comercial</h2><label>Nome<input name="nome" defaultValue={leadEditando.nome} minLength={2} maxLength={120} required/></label><label>Empresa / loja<input name="empresa" defaultValue={leadEditando.empresa} minLength={2} maxLength={120} required/></label><label>E-mail<input type="email" name="email" defaultValue={leadEditando.email ?? ''}/></label><label>Responsável<ResponsavelSelect name="vendedor" nomes={dados?.responsaveis.map(p => p.nome) ?? []} atual={leadEditando.vendedor} defaultValue={leadEditando.vendedor}/></label><label>Etapa<select name="etapa" defaultValue={leadEditando.etapa}>{ETAPAS.map(s => <option key={s.id} value={s.id}>{s.rotulo}</option>)}</select></label><label>Estoque<select name="estoque" defaultValue={leadEditando.estoque}><option value="">Não informado</option>{FAIXAS_ESTOQUE.map(s => <option key={s}>{s}</option>)}</select></label><label>Valor da proposta (R$)<input name="valor" inputMode="decimal" defaultValue={leadEditando.valor == null ? '' : String(leadEditando.valor).replace('.', ',')}/></label><label>Próximo contato<input name="proximo" type="date" defaultValue={leadEditando.proximo_contato ?? ''}/></label><label>Motivo de perda<textarea name="motivo" maxLength={500} defaultValue={leadEditando.motivo_perda}/></label>{erro && <p role="alert" className="ws-erro">{erro}</p>}<div className="ws-dialog-actions"><button type="button" className="ws-button secondary" onClick={() => setEditando(null)}>Cancelar</button><button className="ws-button" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar'}</button></div></form></dialog>}
  </>;
}
