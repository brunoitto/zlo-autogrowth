'use server';

import { clienteServidor } from './supabase/server';

export type DiagnosticLead = { name: string; company: string; email: string; phone: string; inventory: string };

/** Grava o lead da landing page. A tabela `leads` aceita insert anônimo e não
 * permite leitura pelo cliente — quem consulta é o time, pelo painel do
 * Supabase ou por rota autenticada. */
export async function submitDiagnostic(lead: DiagnosticLead): Promise<{ mode: 'demo' }> {
  const digits = lead.phone.replace(/\D/g, '');
  const email = lead.email.trim().toLowerCase();
  if (lead.name.trim().length < 2 || lead.company.trim().length < 2 || email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || digits.length < 10 || digits.length > 15 || !lead.inventory) throw new Error('Dados inválidos');

  const supabase = await clienteServidor();
  const { error } = await supabase.from('leads').insert({
    nome: lead.name.trim(),
    empresa: lead.company.trim(),
    email,
    telefone: digits,
    estoque: lead.inventory,
  });

  if (error) throw new Error('Não foi possível enviar agora. Tente novamente.');
  return { mode: 'demo' };
}
