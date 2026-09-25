'use server';

import { revalidatePath } from 'next/cache';
import { exigirAdmin } from '@/lib/admin';
import type { Resultado } from './workspace';

const ok: Resultado = { ok: true };
const falha = (erro: string): Resultado => ({ ok: false, erro });

function falhaDoBanco(error: { message: string }, acao: string): Resultado {
  console.error(`Falha ao ${acao}:`, error.message);
  return falha('Não foi possível salvar agora. Tente novamente.');
}

const texto = (valor: unknown, max: number) => String(valor ?? '').trim().slice(0, max);
const uuid = (valor: unknown) => typeof valor === 'string' && /^[0-9a-f-]{36}$/i.test(valor);

export type AgenteForm = {
  nome: string; loja_nome: string; tom: string; instrucoes: string; saudacao: string;
  transferencia: string; horarios: string; liberado: boolean; ativo: boolean;
  modelo: string; temperatura: number; limite_mensal_usd: number | null;
};

export async function salvarAgenteAdmin(lojaId: string, agente: AgenteForm): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  if (!uuid(lojaId)) return falha('Loja inválida.');
  if (texto(agente.nome, 80).length < 2) return falha('Informe o nome do agente.');
  const limite = agente.limite_mensal_usd;
  if (limite !== null && !(Number.isFinite(limite) && limite >= 0)) return falha('Limite mensal inválido.');
  if (!(Number.isFinite(agente.temperatura) && agente.temperatura >= 0 && agente.temperatura <= 2)) return falha('A temperatura vai de 0 a 2.');

  const { error } = await supabase.rpc('admin_salvar_agente', {
    p_loja: lojaId,
    p_nome: texto(agente.nome, 80),
    p_loja_nome: texto(agente.loja_nome, 120),
    p_tom: texto(agente.tom, 80),
    p_instrucoes: texto(agente.instrucoes, 8000),
    p_saudacao: texto(agente.saudacao, 2000),
    p_transferencia: texto(agente.transferencia, 2000),
    p_horarios: texto(agente.horarios, 120),
    p_liberado: Boolean(agente.liberado),
    p_ativo: Boolean(agente.ativo),
    p_modelo: texto(agente.modelo, 100),
    p_temperatura: agente.temperatura,
    p_limite_mensal_usd: limite,
  });

  if (error) return falhaDoBanco(error, 'salvar o agente pelo admin');
  revalidatePath('/admin', 'layout');
  revalidatePath('/dashboard', 'layout');
  return ok;
}

export async function definirLoja(lojaId: string, ativa: boolean, observacoes: string, modeloAssistente: string): Promise<Resultado> {
  const { supabase, papel } = await exigirAdmin();
  // O banco também recusa; aqui a mensagem é clara.
  if (papel !== 'admin') return falha('Somente o administrador completo altera a conta do cliente.');
  if (!uuid(lojaId)) return falha('Loja inválida.');

  const { error } = await supabase.rpc('admin_definir_loja', {
    p_loja: lojaId,
    p_ativa: Boolean(ativa),
    p_observacoes: texto(observacoes, 4000),
    p_modelo_assistente: texto(modeloAssistente, 100),
  });

  if (error) return falhaDoBanco(error, 'atualizar a loja');
  revalidatePath('/admin', 'layout');
  return ok;
}

export async function salvarModelo(id: string, nome: string, entrada: number, saida: number, ativo: boolean): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const chave = texto(id, 100).toLowerCase();
  if (!/^[a-z0-9][a-z0-9._/:-]{1,99}$/.test(chave)) return falha('Use o ID no formato fabricante/modelo, como openai/gpt-5.4-mini.');
  if (texto(nome, 80).length < 2) return falha('Informe o nome do modelo.');
  if (![entrada, saida].every(v => Number.isFinite(v) && v >= 0)) return falha('Preços inválidos.');

  const { error } = await supabase.rpc('admin_salvar_modelo', {
    p_id: chave, p_nome: texto(nome, 80), p_preco_entrada: entrada, p_preco_saida: saida, p_ativo: Boolean(ativo),
  });

  if (error) return falhaDoBanco(error, 'salvar o modelo');
  revalidatePath('/admin', 'layout');
  return ok;
}

const STATUS_SOLICITACAO = ['aberta', 'em_andamento', 'concluida', 'cancelada'];

export async function atualizarSolicitacao(id: string, status: string, resposta: string): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  if (!uuid(id) || !STATUS_SOLICITACAO.includes(status)) return falha('Dados inválidos.');

  const { error } = await supabase.rpc('admin_atualizar_solicitacao', { p_id: id, p_status: status, p_resposta: texto(resposta, 4000) });
  if (error) return falhaDoBanco(error, 'atualizar a solicitação');
  revalidatePath('/admin/solicitacoes');
  revalidatePath('/dashboard', 'layout');
  return ok;
}
