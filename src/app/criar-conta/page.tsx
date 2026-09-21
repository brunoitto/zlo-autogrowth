import type { Metadata } from 'next';
import { connection } from 'next/server';
import Link from 'next/link';
import { AuthForm } from '@/components/auth-form';
import { criarConta } from '@/lib/acoes/auth';
import '../auth.css';

export const metadata: Metadata = { title: 'Criar conta | ZLO AutoGrowth', robots: { index: false, follow: false } };

// A CSP usa nonce, e o nonce só existe quando há requisição. Sem isto o
// Next geraria esta página no build e o navegador bloquearia os scripts dela.
export default async function CriarContaPage() {
  await connection();
  return (
    <AuthForm
      acao={criarConta}
      titulo="Criar sua conta"
      descricao="No passo seguinte você cadastra a loja."
      rotulo="Criar conta"
      rodape={<>Já tem conta? <Link href="/entrar">Entrar</Link></>}
    >
      <label>E-mail<input name="email" type="email" required autoComplete="email" /></label>
      <label>Senha<input name="senha" type="password" required minLength={8} autoComplete="new-password" /></label>
    </AuthForm>
  );
}
