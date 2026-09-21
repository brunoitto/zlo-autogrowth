import Link from 'next/link';
import { connection } from 'next/server';

// Dinâmica pelo mesmo motivo das demais: a CSP usa nonce, que só existe
// quando há requisição.
export default async function NaoEncontrada() {
  await connection();
  return (
    <main className="container privacy">
      <h1>Página não encontrada</h1>
      <p>O endereço acessado não existe ou foi movido.</p>
      <p><Link href="/">← Voltar para a AutoGrowth</Link></p>
    </main>
  );
}
