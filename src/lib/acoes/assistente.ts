'use server';

import { revalidatePath } from 'next/cache';
import { clienteServidor } from '@/lib/supabase/server';
import { exigirLoja } from '@/lib/sessao';
import type { AssistantNumber } from '@/components/workspace/data';

type Resultado<T = object> = ({ ok: true } & T) | { ok: false; erro: string };

const MAXIMO_NUMEROS = 10;
const falha = (erro: string) => ({ ok: false as const, erro });

/** Só dono e gestor dão acesso aos dados da loja por WhatsApp. O RLS barra de
 * qualquer forma; checar antes troca o erro genérico por um claro. */
async function contexto() {
  const loja = await exigirLoja();
  const supabase = await clienteServidor();
  const pode = loja.papel === 'dono' || loja.papel === 'gestor';
  return { loja, supabase, pode };
}

/** '(11) 99999-0101' → '5511999990101'. Sem DDI, assume Brasil. */
function normalizarTelefone(valor: string) {
  const d = valor.replace(/\D/g, '');
  return d.length === 10 || d.length === 11 ? `55${d}` : d;
}

/** Mesma regra de public.telefone_canonico: celular BR sem o nono dígito. */
const canonico = (t: string) => (/^55\d{2}9\d{8}$/.test(t) ? t.slice(0, 4) + t.slice(5) : t);

export async function adicionarNumeroAssistente(nome: string, telefone: string, podeAlterar: boolean): Promise<Resultado<{ numero: AssistantNumber }>> {
  const { loja, supabase, pode } = await contexto();
  if (!pode) return falha('Só o dono ou o gestor da loja podem liberar números.');

  const limpo = nome.trim();
  const numero = normalizarTelefone(telefone);
  if (limpo.length < 2 || limpo.length > 80) return falha('Informe o nome de quem vai usar o número.');
  if (!/^\d{12,15}$/.test(numero)) return falha('Número inválido. Use DDD e número, ex.: (11) 99999-0101.');

  const [{ data: conexao }, { count }] = await Promise.all([
    supabase.from('conexoes').select('numero').maybeSingle(),
    supabase.from('numeros_assistente').select('id', { count: 'exact', head: true }),
  ]);
  // Mensagem do próprio número da loja para ele mesmo não chega como
  // conversa: cadastrar ele aqui não funcionaria.
  if (conexao?.numero && canonico(conexao.numero) === canonico(numero)) return falha('Este é o número conectado da loja. Cadastre o celular de quem vai conversar com a assistente.');
  if ((count ?? 0) >= MAXIMO_NUMEROS) return falha(`Limite de ${MAXIMO_NUMEROS} números atingido.`);

  const { data, error } = await supabase.from('numeros_assistente')
    .insert({ loja_id: loja.id, nome: limpo, telefone: numero, pode_alterar: podeAlterar })
    .select('id, nome, telefone, pode_alterar').single();
  if (error?.code === '23505') return falha('Este número já está cadastrado.');
  if (error || !data) {
    console.error('Falha ao cadastrar número da assistente:', error?.message);
    return falha('Não foi possível salvar agora. Tente novamente.');
  }

  revalidatePath('/dashboard', 'layout');
  return { ok: true, numero: { id: data.id, name: data.nome, phone: data.telefone, canEdit: data.pode_alterar } };
}

export async function alterarPermissaoAssistente(id: string, podeAlterar: boolean): Promise<Resultado> {
  const { supabase, pode } = await contexto();
  if (!pode) return falha('Só o dono ou o gestor da loja podem alterar permissões.');
  const { error } = await supabase.from('numeros_assistente').update({ pode_alterar: podeAlterar }).eq('id', id);
  if (error) {
    console.error('Falha ao alterar permissão da assistente:', error.message);
    return falha('Não foi possível salvar agora. Tente novamente.');
  }
  revalidatePath('/dashboard', 'layout');
  return { ok: true };
}

export async function removerNumeroAssistente(id: string): Promise<Resultado> {
  const { supabase, pode } = await contexto();
  if (!pode) return falha('Só o dono ou o gestor da loja podem remover números.');
  const { error } = await supabase.from('numeros_assistente').delete().eq('id', id);
  if (error) {
    console.error('Falha ao remover número da assistente:', error.message);
    return falha('Não foi possível remover agora. Tente novamente.');
  }
  revalidatePath('/dashboard', 'layout');
  return { ok: true };
}
