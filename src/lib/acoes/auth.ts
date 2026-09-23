'use server';

import { redirect } from 'next/navigation';
import { clienteServidor } from '@/lib/supabase/server';

export type EstadoForm = { erro?: string };

const emailValido = (valor: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);

/** Aceita apenas caminho dentro do site. `//site-falso.com` e `/\site-falso.com`
 * começam com barra mas o navegador os lê como endereço externo — sem esta
 * checagem, um link de login com ?proximo= levaria o usuário para fora depois
 * de autenticar. A página /entrar já filtra, mas a validação precisa estar aqui:
 * o campo é oculto no formulário e qualquer um pode postar direto na action. */
function caminhoInterno(valor: string) {
  const limpo = valor.trim();
  if (!limpo.startsWith('/')) return '/dashboard';
  if (limpo.startsWith('//') || limpo.startsWith('/\\')) return '/dashboard';
  return limpo;
}

export async function entrar(_anterior: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = String(form.get('email') ?? '').trim();
  const senha = String(form.get('senha') ?? '');
  const proximo = caminhoInterno(String(form.get('proximo') ?? '/dashboard'));

  if (!emailValido(email) || senha.length < 6) return { erro: 'Informe e-mail e senha válidos.' };

  const supabase = await clienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });

  // O Supabase só responde "e-mail não confirmado" depois de conferir a
  // senha, então dizer isso não revela a existência da conta para quem não
  // tem a senha — e evita que o usuário ache que errou a senha.
  if (error?.code === 'email_not_confirmed') return { erro: 'Confirme seu e-mail pelo link que enviamos antes de entrar.' };
  // Mensagem genérica de propósito: dizer "e-mail não existe" permite
  // descobrir quem tem conta no sistema.
  if (error) return { erro: 'E-mail ou senha incorretos.' };

  redirect(proximo);
}

export async function criarConta(_anterior: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = String(form.get('email') ?? '').trim();
  const senha = String(form.get('senha') ?? '');

  if (!emailValido(email)) return { erro: 'Informe um e-mail válido.' };
  if (senha.length < 8) return { erro: 'A senha precisa de ao menos 8 caracteres.' };

  const supabase = await clienteServidor();
  const { data, error } = await supabase.auth.signUp({ email, password: senha });

  // Repassar error.message diria "User already registered", o que transforma o
  // cadastro em uma forma de descobrir quem já é cliente. A resposta é a mesma
  // do caminho de sucesso sem sessão.
  if (error) {
    console.error('Falha no cadastro:', error.message);
    return { erro: 'Confira seu e-mail para confirmar a conta e depois faça login.' };
  }
  if (!data.session) return { erro: 'Confira seu e-mail para confirmar a conta e depois faça login.' };

  redirect('/criar-loja');
}

export async function criarLoja(_anterior: EstadoForm, form: FormData): Promise<EstadoForm> {
  const nome = String(form.get('nome') ?? '').trim();
  const email = String(form.get('email') ?? '').trim();
  const timezone = String(form.get('timezone') ?? 'America/Sao_Paulo');

  if (nome.length < 2) return { erro: 'Informe o nome da loja.' };
  if (email && !emailValido(email)) return { erro: 'Informe um e-mail válido.' };

  const supabase = await clienteServidor();
  const { error } = await supabase.rpc('criar_loja', {
    p_nome: nome,
    p_email: email,
    p_timezone: timezone,
  });

  if (error) {
    // P0001 é o código de `raise exception` — são as mensagens que a própria
    // função escreveu para o usuário. Qualquer outro código é erro de banco e
    // expõe nome de tabela ou de constraint, então vira mensagem genérica.
    if (error.code === 'P0001') return { erro: error.message };
    console.error('Falha ao criar loja:', error);
    return { erro: 'Não foi possível criar a loja agora. Tente novamente.' };
  }
  redirect('/dashboard');
}

export async function sair() {
  const supabase = await clienteServidor();
  await supabase.auth.signOut();
  redirect('/entrar');
}
