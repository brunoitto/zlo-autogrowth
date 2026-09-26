import { NextResponse, after, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { clienteServico } from '@/lib/supabase/servico';
import { ehConversaIndividual, numeroDoJid, nomeDaInstancia, INSTANCIA_COMERCIAL_ZLO } from '@/lib/evolution';
import { processarMensagemPendente } from '@/lib/atendimento';
import { responderAssistente } from '@/lib/assistente';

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

/** Formato que a Evolution GO de fato envia (pkg/whatsmeow/service/
 * whatsmeow.go, case *events.Message): `event` é "Message", a instância vem
 * em `instanceName` e `data` é o events.Message do whatsmeow, com `Info` e
 * `Message` em PascalCase. A doc publicada (events-system.md) mostra outro
 * formato — "MESSAGE", `instance`, `data.key.remoteJid` — que a instalação
 * nunca manda; ele fica aceito só porque uma atualização pode adotá-lo. Só os
 * campos que usamos; o resto (inclusive o base64 da mídia) é ignorado. */
type Payload = {
  event?: string;
  instanceName?: string;
  instance?: string;
  /** Só no Receipt: "Delivered", "Read" ou "ReadSelf" (o próprio celular leu). */
  state?: string;
  data?: {
    Chat?: string;
    MessageIDs?: string[];
    Info?: {
      Chat?: string; SenderAlt?: string; RecipientAlt?: string;
      IsFromMe?: boolean; ID?: string; PushName?: string;
    };
    Message?: MensagemBruta;
    key?: { remoteJid?: string; fromMe?: boolean; id?: string };
    message?: MensagemBruta;
    pushName?: string;
  };
};

type Evento = { instancia: string; jid: string; fromMe: boolean; id: string; pushName: string; mensagem?: MensagemBruta };

/** Normaliza os dois formatos num só. Conversa com '@lid' (id anônimo do
 * WhatsApp) usa o JID alternativo, que é o número real, quando ele vem. */
function lerEvento(p: Payload): Evento | null {
  if (p.event?.toLowerCase() !== 'message') return null;
  const instancia = p.instanceName ?? p.instance;
  const d = p.data;
  if (!instancia || !d) return null;

  if (d.Info) {
    const i = d.Info;
    const fromMe = i.IsFromMe ?? false;
    const alternativo = fromMe ? i.RecipientAlt : i.SenderAlt;
    const jid = i.Chat?.endsWith('@lid') && alternativo ? alternativo : i.Chat;
    return { instancia, jid: jid ?? '', fromMe, id: i.ID ?? '', pushName: i.PushName ?? '', mensagem: d.Message };
  }

  return {
    instancia,
    jid: d.key?.remoteJid ?? '',
    fromMe: d.key?.fromMe ?? false,
    id: d.key?.id ?? '',
    pushName: d.pushName ?? '',
    mensagem: d.message,
  };
}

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

/** Recibo de entrega/leitura (whatsmeow events.Receipt). Só chega se a
 * instância assinar READ_RECEIPT (ver abrirSessao). "ReadSelf" é a loja
 * lendo a conversa no próprio celular — não diz nada sobre o cliente. */
function lerRecibo(p: Payload): { instancia: string; ids: string[]; estado: 'entregue' | 'lida' } | null {
  if (p.event !== 'Receipt') return null;
  const instancia = p.instanceName ?? p.instance;
  const estado = p.state === 'Delivered' ? 'entregue' : p.state === 'Read' ? 'lida' : null;
  const ids = (p.data?.MessageIDs ?? []).filter(id => typeof id === 'string' && id.length > 0);
  if (!instancia || !estado || !ids.length || p.data?.Chat?.endsWith('@g.us')) return null;
  return { instancia, ids, estado };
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

  const recibo = payload && lerRecibo(payload);
  if (recibo) {
    const supabase = clienteServico();
    if (!supabase) return ignorado();
    const { error } = await supabase.rpc('registrar_recibo_whatsapp', {
      p_instancia: recibo.instancia, p_ids: recibo.ids, p_estado: recibo.estado,
      p_comercial: recibo.instancia === nomeDaInstancia(INSTANCIA_COMERCIAL_ZLO),
    });
    // Recibo perdido só deixa o tique desatualizado; não vale reenvio.
    if (error) console.error('Webhook Evolution: falha ao registrar recibo —', error.message);
    return ignorado();
  }

  const evento = payload && lerEvento(payload);
  if (!evento || !ehConversaIndividual(evento.jid)) return ignorado();

  const lida = lerMensagem(evento.mensagem);
  if (!lida || !evento.id) return ignorado();

  const supabase = clienteServico();
  if (!supabase) {
    // Sem a service_role nada é gravado; 200 silencioso esconderia isso.
    console.error('Webhook Evolution: SUPABASE_SERVICE_ROLE_KEY ausente — mensagem descartada.');
    return ignorado();
  }

  // Número que o dono autorizou em "Assistente no WhatsApp": não é cliente,
  // a conversa vai para a assistente da loja e fica fora do Atendimento.
  const telefone = numeroDoJid(evento.jid);
  if (evento.instancia === nomeDaInstancia(INSTANCIA_COMERCIAL_ZLO)) {
    const { error } = await supabase.rpc('registrar_mensagem_comercial_zlo', {
      p_telefone: telefone, p_external_id: evento.id, p_conteudo: lida.texto,
      p_push_name: evento.pushName, p_from_me: evento.fromMe, p_tipo: lida.tipo,
    });
    if (error) {
      console.error('Webhook comercial ZLO: falha ao registrar mensagem —', error.message);
      return NextResponse.json({ ok: false }, { status: 500 });
    }
    return ignorado();
  }

  const { data: autorizados, error: erroAutorizado } = await supabase.rpc('numero_do_assistente', { p_instancia: evento.instancia, p_telefone: telefone });
  // Falha aqui não derruba o atendimento: a mensagem segue como de cliente.
  if (erroAutorizado) console.error('Webhook Evolution: falha ao consultar números da assistente —', erroAutorizado.message);
  const autorizado = autorizados?.[0];
  if (autorizado) {
    // fromMe aqui é o eco da própria resposta da assistente (ou alguém
    // escrevendo do celular da loja para o gerente) — nada a responder.
    if (evento.fromMe) return ignorado();
    const { error: erroGravar } = await supabase.from('mensagens_assistente').insert({
      loja_id: autorizado.loja_id,
      numero_id: autorizado.id,
      autor: 'usuario',
      conteudo: (lida.tipo === 'texto' ? lida.texto : `[Enviou ${lida.tipo}${lida.texto ? `: ${lida.texto}` : ''}]`).slice(0, 8000),
      external_message_id: evento.id,
    });
    // 23505: reenvio de um evento já processado.
    if (erroGravar?.code === '23505') return ignorado();
    if (erroGravar) {
      console.error('Webhook Evolution: falha ao registrar mensagem da assistente —', erroGravar.message);
      return NextResponse.json({ ok: false }, { status: 500 });
    }
    after(() => responderAssistente(autorizado, telefone));
    return ignorado();
  }

  const { data, error } = await supabase.rpc('registrar_mensagem_whatsapp', {
    p_instancia: evento.instancia,
    p_telefone: telefone,
    p_external_id: evento.id,
    p_conteudo: lida.texto,
    p_push_name: evento.pushName,
    p_from_me: evento.fromMe,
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
