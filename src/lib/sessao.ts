import { redirect } from 'next/navigation';
import { clienteServidor } from './supabase/server';

/** Usuário autenticado, validado contra o servidor do Supabase. */
export async function usuarioAtual() {
  const supabase = await clienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/** Loja do usuário atual, ou null se ele ainda não completou o cadastro. */
export async function lojaAtual() {
  const supabase = await clienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('membros')
    .select('loja_id, papel, lojas(id, nome, email, timezone)')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!data?.lojas) return null;
  return { ...data.lojas, papel: data.papel, userId: user.id, email: user.email ?? '' };
}

/** Porta de entrada das páginas do painel: garante sessão e loja.
 * Cada página chama isto — o proxy sozinho não é garantia de acesso. */
export async function exigirLoja() {
  const supabase = await clienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar');

  const loja = await lojaAtual();
  if (!loja) redirect('/criar-loja');
  return loja;
}

export type Loja = NonNullable<Awaited<ReturnType<typeof lojaAtual>>>;
