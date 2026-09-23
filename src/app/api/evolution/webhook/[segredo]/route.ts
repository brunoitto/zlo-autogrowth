import { NextResponse, after, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { clienteServico } from '@/lib/supabase/servico';
import { ehGrupo, numeroDoJid } from '@/lib/evolution';
import { processarMensagemPendente } from '@/lib/atendimento';

/** A Evolution não assina a chamada do webhook (sem apikey, sem header
 * próprio — confirmado no swagger da instalação e na doc do projeto). O
 * segredo no próprio caminho da URL é a única defesa: sem ele, qualquer um
 * que descubra a rota poderia inserir mensagem falsa em nome de um cliente.
 * Comparação em tempo constante para não vazar o segredo por timing. */
function segredoValido(recebido: string) {
  const esperado = process.env.EVOLUTION_WEBHOOK_SECRET;
  if (!esperado) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Formato conforme docs/wiki/recursos-avancados/events-system.md do
 * evolution-go e o swagger da instalação (v0.7.2). Só os campos que usamos —
 * a Evolution manda mais coisa por evento que ignoramos de propósito. */
type Payload = {
  event?: string;
  instance?: string;
  data?: {
    key?: { remoteJid?: string; fromMe?: boolean; id?: string };
    message?: { conversation?: string; extendedTextMessage?: { text?: string } };
    pushName?: string;
  };
};

/** Sempre 200 para evento que não nos interessa — não é erro, é filtro.
 * Só falha de verdade (nossa, ao gravar) devolve 500, para a Evolution ter
 * motivo pra tentar de novo; o índice de idempotência garante que reenvio
 * não duplica nada. */
const ignorado = () => NextResponse.json({ ok: true });

export async function POST(request: NextRequest, { params }: { params: Promise<{ segredo: string }> }) {
  const { segredo } = await params;
  if (!segredoValido(segredo)) return new NextResponse(null, { status: 404 });

  const payload = (await request.json().catch(() => null)) as Payload | null;
  if (!payload || payload.event !== 'MESSAGE' || !payload.instance) return ignorado();

  const remoteJid = payload.data?.key?.remoteJid;
  if (!remoteJid || ehGrupo(remoteJid)) return ignorado();

  // Mensagem sem texto (mídia, figurinha, enquete...) — fora do escopo desta
  // etapa. Fica de fora do banco em vez de gravar um espaço em branco.
  const texto = payload.data?.message?.conversation ?? payload.data?.message?.extendedTextMessage?.text;
  const externalId = payload.data?.key?.id;
  if (!texto || !externalId) return ignorado();

  const supabase = clienteServico();
  if (!supabase) return ignorado(); // SUPABASE_SERVICE_ROLE_KEY ainda não configurada

  const { data, error } = await supabase.rpc('registrar_mensagem_whatsapp', {
    p_instancia: payload.instance,
    p_telefone: numeroDoJid(remoteJid),
    p_external_id: externalId,
    p_conteudo: texto,
    p_push_name: payload.data?.pushName ?? '',
    p_from_me: payload.data?.key?.fromMe ?? false,
  });

  if (error) {
    console.error('Webhook Evolution: falha ao registrar mensagem —', error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  const resultado = data?.[0];
  // A IA roda depois da resposta ao webhook — a Evolution não espera o LLM.
  if (resultado?.precisa_ia) {
    after(() => processarMensagemPendente(resultado.loja_id, resultado.contato_id, resultado.mensagem_id));
  }

  return NextResponse.json({ ok: true });
}
