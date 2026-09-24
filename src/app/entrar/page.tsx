import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthForm } from '@/components/auth-form';
import { entrar } from '@/lib/acoes/auth';
import '../auth.css';

export const metadata: Metadata = { title: 'Entrar | ZLO AutoGrowth', robots: { index: false, follow: false } };

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ proximo?: string }> }) {
  const { proximo } = await searchParams;
  // Só aceita caminho interno: sem isto, ?proximo=https://site-falso levaria
  // o usuário para fora logo após o login.
  const destino = proximo?.startsWith('/') && !proximo.startsWith('//') ? proximo : '/dashboard';

  return (
    <AuthForm
      acao={entrar}
      titulo="Entrar no AutoGrowth"
      descricao="Acesse o workspace da sua loja."
      rotulo="Entrar"
      rodape={<>Ainda não é cliente? <Link href="/#contato">Agende uma demonstração</Link></>}
    >
      <input type="hidden" name="proximo" value={destino} />
      <label>E-mail<input name="email" type="email" required autoComplete="email" /></label>
      <label>Senha<input name="senha" type="password" required autoComplete="current-password" /></label>
    </AuthForm>
  );
}
