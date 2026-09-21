'use server';

import { redirect } from 'next/navigation';
import { clienteServidor } from '@/lib/supabase/server';

export type EstadoForm = { erro?: string };

const emailValido = (valor: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);

export async function entrar(_anterior: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = String(form.get('email') ?? '').trim();
  const senha = String(form.get('senha') ?? '');
  const proximo = String(form.get('proximo') ?? '/dashboard');

  if (!emailValido(email) || senha.length < 6) return { erro: 'Informe e-mail e senha válidos.' };

  const supabase = await clienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });

  // Mensagem genérica de propósito: dizer "e-mail não existe" permite
  // descobrir quem tem conta no sistema.
  if (error) return { erro: 'E-mail ou senha incorretos.' };

  redirect(proximo.startsWith('/') ? proximo : '/dashboard');
}

export async function criarConta(_anterior: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = String(form.get('email') ?? '').trim();
  const senha = String(form.get('senha') ?? '');

  if (!emailValido(email)) return { erro: 'Informe um e-mail válido.' };
  if (senha.length < 8) return { erro: 'A senha precisa de ao menos 8 caracteres.' };

  const supabase = await clienteServidor();
  const { data, error } = await supabase.auth.signUp({ email, password: senha });

  if (error) return { erro: error.message };
  if (!data.session) return { erro: 'Confira seu e-mail para confirmar a conta e depois faça login.' };

  redirect('/criar-loja');
}

export async function criarLoja(_anterior: EstadoForm, form: FormData): Promise<EstadoForm> {
  const nome = String(form.get('nome') ?? '').trim();
  const email = String(form.get('email') ?? '').trim();
  const timezone = String(form.get('timezone') ?? 'America/Sao_Paulo');

  if (nome.length < 2) return { erro: 'Informe o nome da loja.' };

  const supabase = await clienteServidor();
  const { error } = await supabase.rpc('criar_loja', {
    p_nome: nome,
    p_email: email,
    p_timezone: timezone,
  });

  if (error) return { erro: error.message };
  redirect('/dashboard');
}

export async function sair() {
  const supabase = await clienteServidor();
  await supabase.auth.signOut();
  redirect('/entrar');
}
