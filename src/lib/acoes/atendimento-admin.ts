'use server';

import { revalidatePath } from 'next/cache';
import { adminCompleto, exigirAdmin } from '@/lib/admin';
import { clienteServico } from '@/lib/supabase/servico';
import { abrirSessao, criarInstancia, enviarTexto, INSTANCIA_COMERCIAL_ZLO, lerQrCode, lerStatus } from '@/lib/evolution';
import { paraMensagem, type Contact, type Message } from '@/components/workspace/data';
import type { Tables } from '@/lib/supabase/types';
import { rotuloEtapa, type LeadCrmForm } from '@/lib/crm';
import { salvarLeadCrm } from './crm';
import { assinarMensagem, nomeAssinatura } from '@/lib/assinatura-atendimento';

/** Nenhuma consulta a contatos, mensagens ou instâncias dos lojistas. */
async function contexto() {
  const sessao = await exigirAdmin();
  const db = clienteServico();
  if (!db) throw new Error('O atendimento comercial não está configurado neste ambiente.');
  return { ...sessao, db };
}

export async function carregarAtendimentoAdmin(): Promise<{ responsaveis: { id: string; nome: string }[]; contacts: Contact[]; messages: Record<string, Message[]>; leads: Tables<'leads'>[]; connected: boolean }> {
  const { db } = await contexto();
  const { data: conversas, error } = await db.from('atendimento_zlo_conversas').select('*').order('criada_em', { ascending: false });
  if (error) throw new Error('O atendimento comercial precisa da atualização do banco de dados.');
  const { data: equipe, error: erroEquipe } = await db.from('atendimento_zlo_equipe').select('id, nome').eq('ativo', true).order('nome');
  if (erroEquipe) throw new Error('Aplique a atualização da equipe de atendimento no banco.');
  const responsaveis = equipe ?? [];
  const ids = (conversas ?? []).map(c => c.lead_id);
  const estado = await lerStatus(INSTANCIA_COMERCIAL_ZLO);
  if (!ids.length) return { responsaveis, contacts: [] as Contact[], messages: {} as Record<string, Message[]>, leads: [], connected: estado.ok && estado.dados.conectado };
  const [leads, mensagens] = await Promise.all([
    db.from('leads').select('*').in('id', ids),
    db.from('atendimento_zlo_mensagens').select('*').order('criada_em', { ascending: false }).limit(3000),
  ]);
  if (leads.error || mensagens.error) throw new Error('Não foi possível carregar as conversas comerciais.');
  const historico: Record<string, Message[]> = {};
  for (const m of (mensagens.data ?? []).reverse()) (historico[m.lead_id] ??= []).push(paraMensagem({ ...m, contato_id: m.lead_id }));
  return {
    contacts: (leads.data ?? []).map(l => ({ id: l.id, name: l.nome, phone: conversas?.find(c => c.lead_id === l.id)?.telefone ?? l.telefone, source: 'WhatsApp', stage: rotuloEtapa(l.etapa), owner: l.vendedor, vehicle: '', value: Number(l.valor ?? 0), notes: '', iaPaused: false } satisfies Contact)),
    responsaveis, messages: historico, leads: leads.data ?? [], connected: estado.ok && estado.dados.conectado,
  };
}

export async function responderAtendimentoAdmin(leadId: string, texto: string) {
  const { db } = await contexto();
  if (typeof texto !== 'string' || !texto.trim() || texto.length > 4000) throw new Error('Mensagem inválida.');
  const { data: conversa } = await db.from('atendimento_zlo_conversas').select('telefone').eq('lead_id', leadId).maybeSingle();
  if (!conversa) throw new Error('Conversa não encontrada.');
  const { data: lead } = await db.from('leads').select('vendedor').eq('id', leadId).single();
  await validarResponsavel(db, lead?.vendedor ?? '');
  const assinada = assinarMensagem(lead!.vendedor, texto);
  const estado = await lerStatus(INSTANCIA_COMERCIAL_ZLO);
  if (!estado.ok || !estado.dados.conectado) throw new Error('Conecte o WhatsApp comercial da ZLO para responder.');
  const { data: mensagem, error } = await db.from('atendimento_zlo_mensagens').insert({ lead_id: leadId, autor: 'loja', conteudo: assinada, status: 'enviando' }).select('id').single();
  if (error || !mensagem) throw new Error('Não foi possível registrar a mensagem.');
  const envio = await enviarTexto(INSTANCIA_COMERCIAL_ZLO, conversa.telefone, assinada);
  if (!envio.ok) {
    // Um eco já confirmado é evidência de entrega à API, mesmo com timeout HTTP.
    const { data: confirmada } = await db.from('atendimento_zlo_mensagens').select('external_message_id').eq('id', mensagem.id).single();
    if (confirmada?.external_message_id) return;
    await db.from('atendimento_zlo_mensagens').update({ status: 'falhou' }).eq('id', mensagem.id);
    throw new Error('Não foi possível confirmar o envio. Confira a conversa antes de tentar novamente.');
  }
  const { error: erroStatus } = await db.from('atendimento_zlo_mensagens').update({ status: 'processada', ...(envio.dados.id ? { external_message_id: envio.dados.id } : {}) }).eq('id', mensagem.id);
  if (erroStatus) throw new Error('Mensagem enviada, mas não foi possível atualizar seu status. Atualize a conversa.');
}

export async function conectarWhatsappComercial() {
  const { db, papel } = await contexto();
  if (!adminCompleto(papel)) throw new Error('Apenas administradores podem conectar o WhatsApp comercial.');
  // Verifica a migration antes de criar uma instância que não conseguiria receber.
  const { error } = await db.from('atendimento_zlo_conversas').select('lead_id').limit(1);
  if (error) throw new Error('Aplique a atualização do atendimento comercial no banco antes de conectar.');
  await criarInstancia(INSTANCIA_COMERCIAL_ZLO);
  const sessao = await abrirSessao(INSTANCIA_COMERCIAL_ZLO);
  if (!sessao.ok) throw new Error('Não foi possível iniciar a conexão. Confira a configuração do WhatsApp no servidor.');
  const estado = await lerStatus(INSTANCIA_COMERCIAL_ZLO);
  if (estado.ok && estado.dados.conectado) return { connected: true, qr: '' };
  const qr = await lerQrCode(INSTANCIA_COMERCIAL_ZLO);
  if (!qr.ok || !qr.dados) throw new Error('O QR Code ainda não está disponível. Tente novamente em instantes.');
  return { connected: false, qr: qr.dados };
}

async function validarResponsavel(db: NonNullable<ReturnType<typeof clienteServico>>, nome: string) {
  if (typeof nome !== 'string' || !nomeAssinatura(nome)) throw new Error('Selecione o responsável antes de enviar.');
  const { data, error } = await db.from('atendimento_zlo_equipe').select('id').eq('ativo', true).eq('nome', nome).maybeSingle();
  if (error || !data) throw new Error('Selecione uma pessoa da equipe de atendimento da ZLO.');
}

export async function atribuirResponsavelAdmin(leadId: string, nome: string) {
  const { db } = await contexto();
  if (typeof nome !== 'string') throw new Error('Responsável inválido.');
  if (nome) await validarResponsavel(db, nome);
  const { data: conversa } = await db.from('atendimento_zlo_conversas').select('lead_id').eq('lead_id', leadId).maybeSingle();
  if (!conversa) throw new Error('Conversa não encontrada.');
  const { data, error } = await db.from('leads').update({ vendedor: nome, atualizado_em: new Date().toISOString() }).eq('id', leadId).select('id').single();
  if (error || !data) throw new Error('Não foi possível atribuir o responsável.');
  revalidatePath('/admin/crm');
}

export async function salvarPerfilAtendimentoAdmin(id: string, form: LeadCrmForm) {
  const { db } = await contexto();
  if (form.vendedor) await validarResponsavel(db, form.vendedor);
  return salvarLeadCrm(id, form);
}

export async function adicionarAtendenteAdmin(nome: string) {
  const { db, papel } = await contexto();
  if (!adminCompleto(papel)) throw new Error('Apenas administradores podem alterar a equipe.');
  if (typeof nome !== 'string' || nomeAssinatura(nome).length < 2 || nomeAssinatura(nome).length > 80) throw new Error('Informe um nome entre 2 e 80 caracteres.');
  const limpo = nomeAssinatura(nome);
  const { data: existentes, error: erroLeitura } = await db.from('atendimento_zlo_equipe').select('id, nome');
  if (erroLeitura) throw new Error('Não foi possível consultar a equipe.');
  const existente = existentes?.find(p => p.nome.toLocaleLowerCase('pt-BR') === limpo.toLocaleLowerCase('pt-BR'));
  const { error } = existente
    ? await db.from('atendimento_zlo_equipe').update({ ativo: true }).eq('id', existente.id)
    : await db.from('atendimento_zlo_equipe').insert({ nome: limpo });
  if (error) throw new Error('Não foi possível cadastrar o atendente. Confira se o nome já existe.');
}

export async function removerAtendenteAdmin(id: string) {
  const { db, papel } = await contexto();
  if (!adminCompleto(papel)) throw new Error('Apenas administradores podem alterar a equipe.');
  const { error } = await db.from('atendimento_zlo_equipe').update({ ativo: false }).eq('id', id);
  if (error) throw new Error('Não foi possível remover o atendente.');
}
