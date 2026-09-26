'use server';

import { qualificationQuestions, type Qualification } from './lead-qualification';
import { clienteServidor } from './supabase/server';

export type DiagnosticLead = { name: string; company: string; email: string; phone: string; inventory: string } & Qualification;

/** Grava o lead da landing page. A tabela `leads` aceita insert anônimo e não
 * permite leitura pelo cliente — quem consulta é o time, pelo painel do
 * Supabase ou por rota autenticada. */
export async function submitDiagnostic(lead: DiagnosticLead): Promise<{ mode: 'demo' }> {
  if (!lead || typeof lead !== 'object' || ['name', 'company', 'email', 'phone', 'inventory', ...Object.keys(qualificationQuestions)].some(key => typeof lead[key as keyof DiagnosticLead] !== 'string')) throw new Error('Dados inválidos');
  for (const key of Object.keys(qualificationQuestions) as (keyof Qualification)[]) {
    if (!(qualificationQuestions[key].options as readonly string[]).includes(lead[key])) throw new Error('Dados inválidos');
  }
  if (lead.name.length > 100 || lead.company.length > 120 || !['Até 20 veículos', '21 a 50 veículos', '51 a 100 veículos', 'Mais de 100 veículos'].includes(lead.inventory)) throw new Error('Dados inválidos');
  if (lead.overTen === 'Não, até 10 carros' && lead.inventory !== 'Até 20 veículos') throw new Error('Estoque inconsistente');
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
    qualificacao: Object.fromEntries((Object.keys(qualificationQuestions) as (keyof Qualification)[]).map(key => [qualificationQuestions[key].label, lead[key]])),
  });

  if (error) throw new Error('Não foi possível enviar agora. Tente novamente.');
  return { mode: 'demo' };
}
