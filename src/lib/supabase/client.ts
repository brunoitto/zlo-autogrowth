'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './types';

/** Cliente para componentes de navegador. Usa a chave publishable: o que
 * protege os dados é o RLS no banco, não o segredo da chave. */
export function clienteNavegador() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
