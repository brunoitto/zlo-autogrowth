'use server';

import { revalidatePath } from 'next/cache';
import { clienteServidor } from '@/lib/supabase/server';
import { exigirLoja } from '@/lib/sessao';
import { limparRespostas, obrigatorias } from '@/lib/conhecimento';
import type { Resultado } from './workspace';

const falha = (erro: string) => ({ ok: false as const, erro });
const uuid = (valor: unknown) => typeof valor === 'string' && /^[0-9a-f-]{36}$/i.test(valor);

/** Loja edita só arquivo básico e só dono/gestor: quem barra de verdade é
 * salvar_conhecimento_loja no banco; aqui só troca o erro genérico por um claro. */
export async function salvarArquivoLoja(id: string, conteudo: string): Promise<Resultado> {
  const loja = await exigirLoja();
  if (loja.papel !== 'dono' && loja.papel !== 'gestor') return falha('Só o dono ou o gestor editam a base de conhecimento.');
  if (!uuid(id)) return falha('Arquivo inválido.');
  if (conteudo.length > 60000) return falha('Arquivo grande demais.');

  const supabase = await clienteServidor();
  const { error } = await supabase.rpc('salvar_conhecimento_loja', { p_id: id, p_conteudo: conteudo });
  if (error) {
    console.error('Falha ao salvar arquivo da base:', error.message);
    return falha(error.code === '42501' ? 'Este arquivo é editado pela equipe ZLO.' : 'Não foi possível salvar agora. Tente novamente.');
  }
  revalidatePath('/dashboard', 'layout');
  return { ok: true };
}

export async function salvarEntrevista(respostas: Record<string, string>, enviar: boolean): Promise<Resultado> {
  const loja = await exigirLoja();
  if (loja.papel !== 'dono' && loja.papel !== 'gestor') return falha('Só o dono ou o gestor respondem a entrevista.');

  const limpas = limparRespostas(respostas);
  if (enviar && obrigatorias.some(id => !limpas[id])) return falha('Preencha pelo menos nome da loja, telefones e horário antes de enviar.');

  const supabase = await clienteServidor();
  const { error } = await supabase.rpc('salvar_entrevista', { p_loja: loja.id, p_respostas: limpas, p_enviar: enviar });
  if (error) {
    console.error('Falha ao salvar entrevista:', error.message);
    return falha('Não foi possível salvar agora. Tente novamente.');
  }
  revalidatePath('/dashboard', 'layout');
  revalidatePath('/admin', 'layout');
  return { ok: true };
}
