'use server';

import { revalidatePath } from 'next/cache';
import { exigirAdmin } from '@/lib/admin';
import { caminhoValido, ehNivel, limparRespostas, modelos, paraEntrevista } from '@/lib/conhecimento';
import { gerarBase } from '@/lib/conhecimento-ia';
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

// ---------------------------------------------------------------------------
// Base de conhecimento
// ---------------------------------------------------------------------------

function revalidarConhecimento(lojaId: string) {
  revalidatePath(`/admin/lojas/${lojaId}`, 'layout');
  revalidatePath('/dashboard', 'layout');
}

export async function salvarArquivoAdmin(lojaId: string, id: string | null, caminho: string, conteudo: string, nivel: string): Promise<Resultado & { id?: string }> {
  const { supabase } = await exigirAdmin();
  const limpo = caminho.trim().toLowerCase();
  if (!uuid(lojaId) || (id !== null && !uuid(id))) return falha('Arquivo inválido.');
  if (!caminhoValido(limpo)) return falha('Caminho inválido. Use pasta/arquivo.md, só letras minúsculas, números, _ e -.');
  if (!ehNivel(nivel)) return falha('Nível inválido.');
  if (conteudo.length > 60000) return falha('Arquivo grande demais.');

  const { data, error } = await supabase.rpc('admin_salvar_conhecimento', { p_loja: lojaId, p_id: id, p_caminho: limpo, p_conteudo: conteudo, p_nivel: nivel });
  if (error?.code === '23505') return falha('Já existe um arquivo com este caminho.');
  if (error) return falhaDoBanco(error, 'salvar o arquivo da base');
  revalidarConhecimento(lojaId);
  return { ok: true, id: data };
}

export async function apagarArquivoAdmin(lojaId: string, id: string): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  if (!uuid(lojaId) || !uuid(id)) return falha('Arquivo inválido.');
  const { error } = await supabase.rpc('admin_apagar_conhecimento', { p_id: id });
  if (error) return falhaDoBanco(error, 'apagar o arquivo da base');
  revalidarConhecimento(lojaId);
  return ok;
}

/** Cria as pastas e arquivos-esqueleto que faltam. Não mexe nos que existem. */
export async function criarEstruturaAdmin(lojaId: string): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  if (!uuid(lojaId)) return falha('Loja inválida.');
  const { error } = await supabase.rpc('admin_preencher_conhecimento', { p_loja: lojaId, p_arquivos: modelos, p_origem: 'modelo' });
  if (error) return falhaDoBanco(error, 'criar a estrutura da base');
  revalidarConhecimento(lojaId);
  return ok;
}

export async function salvarEntrevistaAdmin(lojaId: string, respostas: Record<string, string>): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  if (!uuid(lojaId)) return falha('Loja inválida.');
  const { error } = await supabase.rpc('admin_salvar_entrevista', { p_loja: lojaId, p_respostas: limparRespostas(respostas) });
  if (error) return falhaDoBanco(error, 'salvar a entrevista pelo admin');
  revalidarConhecimento(lojaId);
  return ok;
}

/** Preenche a base a partir da entrevista. Arquivos editados à mão (por
 * admin ou loja) não são sobrescritos — o banco garante. */
export async function gerarBaseAdmin(lojaId: string): Promise<Resultado & { gravados?: number }> {
  const { supabase } = await exigirAdmin();
  if (!uuid(lojaId)) return falha('Loja inválida.');

  const [detalhe, entrevista] = await Promise.all([
    supabase.rpc('admin_loja', { p_loja: lojaId }),
    supabase.rpc('admin_entrevista', { p_loja: lojaId }),
  ]);
  const loja = (detalhe.data as { loja?: { nome: string; modelo_assistente: string | null } } | null)?.loja;
  if (!loja) return falha('Loja não encontrada.');
  const { respostas } = paraEntrevista(entrevista.data?.[0] ?? null);
  if (!Object.keys(respostas).length) return falha('A entrevista ainda não tem respostas.');

  const gerado = await gerarBase(lojaId, loja.nome, loja.modelo_assistente, respostas);
  if (!gerado.ok) return falha(gerado.erro);

  // Esqueleto primeiro: garante as pastas que a IA não preencheu.
  const estrutura = await supabase.rpc('admin_preencher_conhecimento', { p_loja: lojaId, p_arquivos: modelos, p_origem: 'modelo' });
  if (estrutura.error) return falhaDoBanco(estrutura.error, 'criar a estrutura da base');
  const { data, error } = await supabase.rpc('admin_preencher_conhecimento', { p_loja: lojaId, p_arquivos: gerado.arquivos, p_origem: 'ia' });
  if (error) return falhaDoBanco(error, 'gravar a base gerada');
  await supabase.rpc('admin_marcar_entrevista_gerada', { p_loja: lojaId });

  revalidarConhecimento(lojaId);
  return { ok: true, gravados: data ?? 0 };
}
