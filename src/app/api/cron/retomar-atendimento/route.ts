import { NextResponse, type NextRequest } from 'next/server';
import { clienteServico } from '@/lib/supabase/servico';
import { processarMensagemPendente } from '@/lib/atendimento';

/** Rede de segurança do webhook: se a função caiu no meio do `after()` (ex.:
 * estourou o maxDuration esperando a OpenAI), a mensagem fica 'pendente' pra
 * sempre sem isto. Varre o que ficou parado e tenta de novo. O caminho
 * normal é o `after()` no próprio webhook — isto só cobre a exceção. */
const LIMITE_POR_EXECUCAO = 20;
const IDADE_MINIMA_MS = 60_000; // não disputa com um `after()` ainda em andamento

export async function GET(request: NextRequest) {
  const auth = request.headers.get('authorization');
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse(null, { status: 401 });

  const supabase = clienteServico();
  if (!supabase) return NextResponse.json({ processadas: 0 });

  // 'falhou' é terminal de propósito (recuar() só chega lá com tentativas no
  // limite) — não entra aqui. Só 'pendente' represa: a primeira tentativa que
  // nunca rodou, ou uma que recuar() liberou para tentar de novo.
  const limite = new Date(Date.now() - IDADE_MINIMA_MS).toISOString();
  const { data: pendentes } = await supabase
    .from('mensagens')
    .select('id, loja_id, contato_id')
    .eq('status', 'pendente')
    .lt('criada_em', limite)
    .limit(LIMITE_POR_EXECUCAO);

  for (const mensagem of pendentes ?? []) {
    await processarMensagemPendente(mensagem.loja_id, mensagem.contato_id, mensagem.id);
  }

  return NextResponse.json({ processadas: pendentes?.length ?? 0 });
}
