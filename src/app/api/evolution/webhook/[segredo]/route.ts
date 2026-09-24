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
    message?: MensagemBruta;
    pushName?: string;
  };
};

type ComLegenda = { caption?: string };
type MensagemBruta = {
  conversation?: string;
  extendedTextMessage?: { text?: string };
  imageMessage?: ComLegenda;
  videoMessage?: ComLegenda;
  audioMessage?: object;
  documentMessage?: ComLegenda & { fileName?: string; title?: string };
  documentWithCaptionMessage?: { message?: { documentMessage?: ComLegenda & { fileName?: string } } };
  stickerMessage?: object;
  locationMessage?: { name?: string; address?: string };
  liveLocationMessage?: object;
  contactMessage?: { displayName?: string };
  contactsArrayMessage?: { displayName?: string };
};

/** Tipo e texto do que chegou. Mídia ainda não é baixada: guarda o tipo e a
 * legenda (ou o nome do arquivo) para a tela e para a IA. Reação, edição,
 * apagamento e mensagens de protocolo devolvem null — não viram conversa. */
function lerMensagem(m: MensagemBruta | undefined): { tipo: string; texto: string } | null {
  if (!m) return null;
  const texto = m.conversation ?? m.extendedTextMessage?.text;
  if (texto) return { tipo: 'texto', texto };
  if (m.imageMessage) return { tipo: 'imagem', texto: m.imageMessage.caption ?? '' };
  if (m.videoMessage) return { tipo: 'video', texto: m.videoMessage.caption ?? '' };
  if (m.audioMessage) return { tipo: 'audio', texto: '' };
  const doc = m.documentMessage ?? m.documentWithCaptionMessage?.message?.documentMessage;
  if (doc) return { tipo: 'documento', texto: doc.caption || doc.fileName || '' };
  if (m.stickerMessage) return { tipo: 'figurinha', texto: '' };
  if (m.locationMessage) return { tipo: 'localizacao', texto: [m.locationMessage.name, m.locationMessage.address].filter(Boolean).join(' — ') };
  if (m.liveLocationMessage) return { tipo: 'localizacao', texto: 'Localização em tempo real' };
  const cartao = m.contactMessage ?? m.contactsArrayMessage;
  if (cartao) return { tipo: 'contato', texto: cartao.displayName ?? '' };
  return null;
}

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

  const lida = lerMensagem(payload.data?.message);
  const externalId = payload.data?.key?.id;
  if (!lida || !externalId) return ignorado();

  const supabase = clienteServico();
  if (!supabase) return ignorado(); // SUPABASE_SERVICE_ROLE_KEY ainda não configurada

  const { data, error } = await supabase.rpc('registrar_mensagem_whatsapp', {
    p_instancia: payload.instance,
    p_telefone: numeroDoJid(remoteJid),
    p_external_id: externalId,
    p_conteudo: lida.texto,
    p_push_name: payload.data?.pushName ?? '',
    p_from_me: payload.data?.key?.fromMe ?? false,
    p_tipo: lida.tipo,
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
