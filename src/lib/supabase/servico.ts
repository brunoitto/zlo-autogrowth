import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

/** Cliente com a service_role key: ignora RLS por completo. Só existe por
 * causa do webhook da Evolution, que chega sem sessão do Supabase Auth (é a
 * VPS chamando o nosso servidor, não um usuário logado) — não há como
 * autenticar isso como `authenticated` para passar pelas policies normais.
 * O atendimento comercial da ZLO também o usa, somente após exigirAdmin;
 * seus dados ficam em tabelas próprias, separadas dos lojistas.
 *
 * Nunca importe este arquivo de código que possa rodar no navegador: a
 * service_role key dá acesso de leitura e escrita a TODAS as lojas. O guarda
 * abaixo transforma isso em erro imediato, como em src/lib/evolution.ts. */
if (typeof window !== 'undefined') {
  throw new Error('src/lib/supabase/servico.ts é código de servidor e não pode ser importado no cliente.');
}

export function clienteServico() {
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!chave) return null;

  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, chave, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
