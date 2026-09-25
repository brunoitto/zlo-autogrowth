'use server';
import { revalidatePath } from 'next/cache';
import { exigirAdmin } from '@/lib/admin';
import { sincronizarContaAds } from '@/lib/meta-ads';
import type { Resultado } from './workspace';
const uuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
function atualizar() { revalidatePath('/admin/ads'); revalidatePath('/dashboard/ads'); }
export async function salvarContaAds(loja: string, dados: { conta: string; meta: number | null; observacoes: string }): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  if (!uuid(loja) || !/^\d{5,30}$/.test(dados.conta)) return { ok: false, erro: 'Informe uma loja e um ID de conta de anúncios válidos.' };
  if (dados.meta !== null && (!Number.isFinite(dados.meta) || dados.meta < 0 || dados.meta > 999999999999.99)) return { ok: false, erro: 'Meta de investimento inválida.' };
  if (typeof dados.observacoes !== 'string' || dados.observacoes.length > 2000) return { ok: false, erro: 'Use até 2.000 caracteres nas observações.' };
  const { error } = await supabase.rpc('admin_ads_salvar_conta', { p_loja: loja, p_conta: dados.conta, p_meta: dados.meta, p_observacoes: dados.observacoes.trim() });
  if (error) return { ok: false, erro: 'Não foi possível salvar. Confira se a conta já está vinculada a outra loja. Uma conta com histórico não pode ser trocada.' };
  atualizar(); return { ok: true };
}
export async function sincronizarAds(loja: string): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  if (!uuid(loja)) return { ok: false, erro: 'Loja inválida.' };
  const { data: conta, error } = await supabase.from('ads_contas').select('*').eq('loja_id', loja).maybeSingle();
  if (error || !conta) return { ok: false, erro: 'Vincule primeiro a conta de anúncios desta loja.' };
  try { await sincronizarContaAds(supabase, conta); }
  catch (erro) { return { ok: false, erro: erro instanceof Error ? erro.message : 'Não foi possível sincronizar.' }; }
  atualizar(); return { ok: true };
}
