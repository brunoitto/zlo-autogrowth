'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import type { ReactNode } from 'react';
import type { EstadoForm } from '@/lib/acoes/auth';

function Enviar({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending}>{pending ? 'Aguarde…' : children}</button>;
}

export function AuthForm({
  acao, titulo, descricao, rotulo, children, rodape,
}: {
  acao: (anterior: EstadoForm, form: FormData) => Promise<EstadoForm>;
  titulo: string;
  descricao: string;
  rotulo: string;
  children: ReactNode;
  rodape?: ReactNode;
}) {
  const [estado, enviar] = useActionState(acao, {});
  return (
    <main className="auth-shell">
      <form className="auth-card" action={enviar}>
        <h1>{titulo}</h1>
        <p className="auth-sub">{descricao}</p>
        {estado.erro && <p className="auth-erro" role="alert">{estado.erro}</p>}
        {children}
        <Enviar>{rotulo}</Enviar>
        {rodape && <p className="auth-rodape">{rodape}</p>}
      </form>
    </main>
  );
}
