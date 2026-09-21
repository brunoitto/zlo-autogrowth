import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { criarLoja } from '@/lib/acoes/auth';
import { lojaAtual, usuarioAtual } from '@/lib/sessao';
import '../auth.css';

export const metadata: Metadata = { title: 'Cadastrar loja | ZLO AutoGrowth', robots: { index: false, follow: false } };

export default async function CriarLojaPage() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect('/entrar');
  if (await lojaAtual()) redirect('/dashboard');

  return (
    <AuthForm
      acao={criarLoja}
      titulo="Cadastrar sua loja"
      descricao="Os dados da sua operação ficam isolados dos demais lojistas."
      rotulo="Criar loja"
    >
      <label>Nome da loja<input name="nome" required minLength={2} maxLength={120} /></label>
      <label>E-mail de contato<input name="email" type="email" defaultValue={usuario.email ?? ''} /></label>
      <label>Fuso horário
        <select name="timezone" defaultValue="America/Sao_Paulo">
          <option>America/Sao_Paulo</option>
          <option>America/Manaus</option>
          <option>America/Rio_Branco</option>
        </select>
      </label>
    </AuthForm>
  );
}
