'use server';

import { revalidatePath } from 'next/cache';
import { exigirAdmin } from '@/lib/admin';
import { ehCategoria, ehNatureza, type LancamentoForm } from '@/lib/financeiro';
import type { Resultado } from './workspace';

const falha = (erro: string) => ({ ok: false as const, erro });
const texto = (valor: unknown, max: number) => String(valor ?? '').trim().slice(0, max);
const uuid = (valor: unknown): valor is string => typeof valor === 'string' && /^[0-9a-f-]{36}$/i.test(valor);
const data = (valor: unknown) => typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor);

/** Sem notFound aqui: action devolve erro legível. O banco também recusa. */
async function exigirBigBoss() {
  const sessao = await exigirAdmin();
  return sessao.papel === 'big_boss' ? sessao : null;
}

function falhaDoBanco(error: { message: string }, acao: string) {
  console.error(`Falha ao ${acao}:`, error.message);
  return falha('Não foi possível salvar agora. Tente novamente.');
}

export async function salvarLancamento(id: string | null, form: LancamentoForm): Promise<Resultado> {
  const sessao = await exigirBigBoss();
  if (!sessao) return falha('Somente o BIG BOSS acessa o financeiro.');
  if (id !== null && !uuid(id)) return falha('Lançamento inválido.');

  if (!ehNatureza(form.natureza) || !ehCategoria(form.natureza, form.categoria)) return falha('Categoria inválida.');
  const valor = Number(texto(form.valor, 20).replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(valor) || valor <= 0) return falha('Informe um valor maior que zero.');
  if (!data(form.vencimento)) return falha('Informe o vencimento.');
  if (form.pago && !data(form.pago_em)) return falha('Informe a data do pagamento.');
  if (form.loja_id && !uuid(form.loja_id)) return falha('Cliente inválido.');
  const cliente = texto(form.cliente, 120);
  if (!form.loja_id && !cliente && form.natureza === 'entrada') return falha('Escolha a loja ou informe quem paga.');
  const meses = id ? 1 : Math.trunc(Number(form.meses || 1));
  if (!(meses >= 1 && meses <= 36)) return falha('Repetição deve ser de 1 a 36 meses.');

  const { error } = await sessao.supabase.rpc('admin_fin_salvar', {
    p_id: id,
    p_natureza: form.natureza,
    p_categoria: form.categoria,
    p_loja: form.loja_id || null,
    p_cliente: cliente,
    p_descricao: texto(form.descricao, 300),
    p_valor: Math.round(valor * 100) / 100,
    p_vencimento: form.vencimento,
    p_pago_em: form.pago ? form.pago_em : null,
    p_meses: meses,
  });
  if (error) return falhaDoBanco(error, 'salvar o lançamento');
  revalidatePath('/admin/financeiro');
  return { ok: true };
}

export async function pagarLancamento(id: string, pagoEm: string | null): Promise<Resultado> {
  const sessao = await exigirBigBoss();
  if (!sessao) return falha('Somente o BIG BOSS acessa o financeiro.');
  if (!uuid(id) || (pagoEm !== null && !data(pagoEm))) return falha('Dados inválidos.');

  const { error } = await sessao.supabase.rpc('admin_fin_pagar', { p_id: id, p_pago_em: pagoEm });
  if (error) return falhaDoBanco(error, 'registrar o pagamento');
  revalidatePath('/admin/financeiro');
  return { ok: true };
}

export async function excluirLancamento(id: string, serie: boolean): Promise<Resultado> {
  const sessao = await exigirBigBoss();
  if (!sessao) return falha('Somente o BIG BOSS acessa o financeiro.');
  if (!uuid(id)) return falha('Lançamento inválido.');

  const { error } = await sessao.supabase.rpc('admin_fin_excluir', { p_id: id, p_serie: serie });
  if (error) return falhaDoBanco(error, 'excluir o lançamento');
  revalidatePath('/admin/financeiro');
  return { ok: true };
}
