import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { Database } from './types';

/** Cliente para Server Components, Server Actions e Route Handlers.
 * Crie um por requisição — nunca guarde em variável de módulo, senão a sessão
 * de um usuário vazaria para a requisição de outro. */
export async function clienteServidor() {
  const cookieStore = await cookies();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: cookiesToSet => {
          try {
            for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
          } catch {
            // Server Components não podem escrever cookies. O proxy já renovou
            // a sessão antes de chegar aqui, então ignorar é seguro.
          }
        },
      },
    },
  );
}
