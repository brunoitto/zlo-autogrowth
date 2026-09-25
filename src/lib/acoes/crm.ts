'use server';

import { revalidatePath } from 'next/cache';
import { adminCompleto, exigirAdmin } from '@/lib/admin';
import { ehEtapa, FAIXAS_ESTOQUE, type LeadCrmForm, type NotaCrm } from '@/lib/crm';
import type { Resultado } from './workspace';

const falha = (erro: string) => ({ ok: false as const, erro });
const texto = (valor: unknown, max: number) => String(valor ?? '').trim().slice(0, max);
const uuid = (valor: unknown): valor is string => typeof valor === 'string' && /^[0-9a-f-]{36}$/i.test(valor);

function falhaDoBanco(error: { message: string }, acao: string) {
  console.error(`Falha ao ${acao}:`, error.message);
  return falha('Não foi possível salvar agora. Tente novamente.');
}

/** Cria (sem id) ou atualiza um lead. Devolve o id para a tela abrir o
 * histórico do lead recém-criado. */
export async function salvarLeadCrm(id: string | null, form: LeadCrmForm): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  const { supabase } = await exigirAdmin();
  if (id !== null && !uuid(id)) return falha('Lead inválido.');

  const nome = texto(form.nome, 120);
  const empresa = texto(form.empresa, 120);
  const email = texto(form.email, 254).toLowerCase();
  const telefone = String(form.telefone ?? '').replace(/\D/g, '');
  const valor = texto(form.valor, 20).replace(/\./g, '').replace(',', '.');
  const proximo = texto(form.proximo_contato, 10);

  if (nome.length < 2) return falha('Informe o nome do contato.');
  if (empresa.length < 2) return falha('Informe o nome da loja.');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return falha('E-mail inválido.');
  if (telefone.length < 10 || telefone.length > 15) return falha('Informe o WhatsApp com DDD.');
  if (form.estoque && !FAIXAS_ESTOQUE.includes(form.estoque)) return falha('Faixa de estoque inválida.');
  if (!ehEtapa(form.etapa)) return falha('Etapa inválida.');
  if (proximo && !/^\d{4}-\d{2}-\d{2}$/.test(proximo)) return falha('Data de próximo contato inválida.');
  if (valor && !(Number.isFinite(Number(valor)) && Number(valor) >= 0)) return falha('Valor inválido.');

  const { data, error } = await supabase.rpc('admin_crm_salvar_lead', {
    p_id: id,
    p_nome: nome,
    p_empresa: empresa,
    p_email: email,
    p_telefone: telefone,
    p_estoque: form.estoque,
    p_etapa: form.etapa,
    p_vendedor: texto(form.vendedor, 80),
    p_proximo_contato: proximo || null,
    p_valor: valor ? Number(valor) : null,
    p_motivo_perda: texto(form.motivo_perda, 500),
  });

  if (error || !data) return falhaDoBanco(error ?? { message: 'sem id' }, 'salvar o lead');
  revalidatePath('/admin/crm');
  return { ok: true, id: data };
}

export async function moverLeadCrm(id: string, etapa: string, motivo = ''): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  if (!uuid(id) || !ehEtapa(etapa)) return falha('Dados inválidos.');

  const { error } = await supabase.rpc('admin_crm_mover', { p_id: id, p_etapa: etapa, p_motivo_perda: texto(motivo, 500) });
  if (error) return falhaDoBanco(error, 'mover o lead');
  revalidatePath('/admin/crm');
  return { ok: true };
}

export async function anotarLeadCrm(id: string, nota: string): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  if (!uuid(id)) return falha('Lead inválido.');
  const conteudo = texto(nota, 4000);
  if (!conteudo) return falha('Escreva a nota antes de salvar.');

  const { error } = await supabase.rpc('admin_crm_anotar', { p_lead: id, p_texto: conteudo });
  if (error) return falhaDoBanco(error, 'salvar a nota');
  revalidatePath('/admin/crm');
  return { ok: true };
}

export async function excluirLeadCrm(id: string): Promise<Resultado> {
  const { supabase, papel } = await exigirAdmin();
  // O banco também recusa; aqui a mensagem é clara.
  if (!adminCompleto(papel)) return falha('Somente o administrador completo exclui leads.');
  if (!uuid(id)) return falha('Lead inválido.');

  const { error } = await supabase.rpc('admin_crm_excluir', { p_id: id });
  if (error) return falhaDoBanco(error, 'excluir o lead');
  revalidatePath('/admin/crm');
  return { ok: true };
}

/** Histórico do lead, carregado quando a ficha abre. */
export async function notasLeadCrm(id: string): Promise<NotaCrm[]> {
  const { supabase } = await exigirAdmin();
  if (!uuid(id)) return [];
  const { data, error } = await supabase.rpc('admin_crm_notas', { p_lead: id });
  if (error) console.error('Falha ao carregar as notas do lead:', error.message);
  return (data ?? []).map(n => ({ ...n, tipo: n.tipo === 'etapa' ? 'etapa' : 'nota' }));
}
