import { NextResponse, type NextRequest } from 'next/server';
import { clienteServico } from '@/lib/supabase/servico';
import { metaAdsConfigurado, sincronizarContaAds } from '@/lib/meta-ads';

export const maxDuration = 300;
export async function GET(request: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get('authorization') !== `Bearer ${segredo}`) return new NextResponse(null, { status: 401 });
  const supabase = clienteServico();
  if (!supabase || !metaAdsConfigurado()) return NextResponse.json({ erro: 'Integração Meta não configurada.' }, { status: 503 });
  // Contas mais antigas primeiro. A paginação evita omitir contas após o teto
  // padrão do PostgREST; o orçamento de execução é explícito na resposta.
  const inicio = Date.now();
  let sincronizadas = 0, falhas = 0, pagina = 0, incompleto = false;
  const contas = [];
  while (true) {
    const { data, error } = await supabase.from('ads_contas').select('*').order('loja_id').range(pagina * 500, (pagina + 1) * 500 - 1);
    if (error) return NextResponse.json({ erro: 'Falha ao listar contas.' }, { status: 500 });
    contas.push(...data);
    if (data.length < 500) break;
    pagina++;
  }
  contas.sort((a, b) => (a.sincronizado_em ?? '').localeCompare(b.sincronizado_em ?? ''));
  for (const conta of contas) {
    if (Date.now() - inicio > 200_000) { incompleto = true; break; }
    try { await sincronizarContaAds(supabase, conta); sincronizadas++; }
    catch { falhas++; }
  }
  return NextResponse.json({ sincronizadas, falhas, incompleto, total: contas.length }, { status: falhas || incompleto ? 503 : 200 });
}
