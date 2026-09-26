import { createHmac } from 'node:crypto';

/** Cliente da Evolution GO. Código de servidor: a URL da VPS, a GLOBAL_API_KEY
 * e o token de cada instância não podem chegar ao navegador em hipótese
 * alguma. O guarda abaixo transforma um import errado em erro imediato, em vez
 * de num vazamento silencioso no bundle. */
if (typeof window !== 'undefined') {
  throw new Error('src/lib/evolution.ts é código de servidor e não pode ser importado no cliente.');
}

/** Rotas conforme a documentação da Evolution GO (docs/wiki/guias-api/
 * api-instances.md). Elas diferem da Evolution API v2 em Node — lá o nome da
 * instância vai no caminho; aqui a instância é identificada pelo token no
 * header. Se a sua versão divergir, é este objeto que muda. */
/** Namespace reservado, distinto dos UUIDs de lojas. */
export const INSTANCIA_COMERCIAL_ZLO = 'comercial-zlo';

const rotas = {
  criar: '/instance/create',
  conectar: '/instance/connect',
  qr: '/instance/qr',
  status: '/instance/status',
  logout: '/instance/logout',
  enviarTexto: '/send/text',
};

type Config = { url: string; chaveGlobal: string; segredo: string; webhook: string };

/** Lida na chamada, não no topo do módulo: em build a variável pode não
 * existir e não há motivo para quebrar o deploy inteiro por isso. */
function config(): Config | null {
  const url = process.env.EVOLUTION_URL?.replace(/\/$/, '');
  const chaveGlobal = process.env.EVOLUTION_API_KEY;
  const segredo = process.env.EVOLUTION_TOKEN_SECRET;
  if (!url || !chaveGlobal || !segredo) return null;
  return { url, chaveGlobal, segredo, webhook: process.env.EVOLUTION_WEBHOOK_URL ?? '' };
}

/** Nome da instância na Evolution. Igual à coluna gerada `conexoes.instancia`:
 * derivado do loja_id, nunca escolhido pelo usuário. */
export function nomeDaInstancia(lojaId: string) {
  return `zlo-${lojaId.replaceAll('-', '')}`;
}

/** Token da instância. Derivado, não armazenado: o banco não guarda nenhuma
 * credencial da Evolution, então um dump dele não dá acesso a WhatsApp nenhum.
 * Trocar EVOLUTION_TOKEN_SECRET invalida todos os tokens de uma vez — é a
 * rotação de emergência. */
function tokenDaInstancia(lojaId: string, segredo: string) {
  return createHmac('sha256', segredo).update(lojaId).digest('hex');
}

export type Resposta<T> = { ok: true; dados: T } | { ok: false; erro: string; status?: number };

const indisponivel = { ok: false, erro: 'indisponivel' } as const;

/** Uma chamada HTTP à Evolution. O timeout evita que uma VPS fora do ar
 * segure a server action até o limite da função na Vercel. */
async function chamar<T>(
  caminho: string,
  { metodo = 'GET', apikey, corpo }: { metodo?: string; apikey: string; corpo?: unknown },
): Promise<Resposta<T>> {
  const cfg = config();
  if (!cfg) return { ok: false, erro: 'nao_configurado' };

  let resposta: Response;
  try {
    resposta = await fetch(`${cfg.url}${caminho}`, {
      method: metodo,
      headers: { apikey, ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
  } catch (erro) {
    console.error(`Evolution ${metodo} ${caminho}: sem resposta —`, erro);
    return indisponivel;
  }

  const texto = await resposta.text();
  let json: { message?: string; data?: T; error?: string } = {};
  try {
    json = texto ? JSON.parse(texto) : {};
  } catch {
    // Resposta que não é JSON costuma ser página de erro do proxy reverso.
    console.error(`Evolution ${metodo} ${caminho}: resposta não-JSON (${resposta.status}).`);
    return indisponivel;
  }

  if (!resposta.ok) {
    // A mensagem da Evolution pode citar nome de instância e caminho interno,
    // então fica no log. Quem chama decide o texto que o lojista vê.
    console.error(`Evolution ${metodo} ${caminho}: ${resposta.status} —`, json.error ?? json.message ?? texto.slice(0, 200));
    return { ok: false, erro: json.error ?? json.message ?? 'falha', status: resposta.status };
  }

  return { ok: true, dados: (json.data ?? {}) as T };
}

/** A instalação devolve estes campos em PascalCase. Os nomes em minúscula
 * ficam aceitos porque a documentação publicada usa essa forma — uma
 * atualização da Evolution pode voltar a ela. */
type EstadoBruto = {
  Connected?: boolean; LoggedIn?: boolean; Name?: string; Jid?: string;
  connected?: boolean; loggedIn?: boolean; name?: string; jid?: string; myJid?: string;
};
export type EstadoInstancia = { conectado: boolean; jid: string; nome: string };

/** Atenção ao par de campos: `qrcode` é a imagem em data:image/png;base64 e
 * `code` é o texto cru do pareamento. A documentação publicada troca os dois
 * de lugar; o que vale é o que a instalação devolve. */
type QrBruto = { qrcode?: string; code?: string };

export const evolutionConfigurada = () => config() !== null;

/** Cria a instância da loja. Chamada com a chave global — é operação de
 * administração. Se a instância já existe a Evolution recusa, e isso não é
 * erro: o fluxo de conectar passa por aqui toda vez. */
export async function criarInstancia(lojaId: string) {
  const cfg = config();
  if (!cfg) return { ok: false as const, erro: 'nao_configurado' };

  return chamar<{ name: string }>(rotas.criar, {
    metodo: 'POST',
    apikey: cfg.chaveGlobal,
    // O corpo aceita só estes campos (swagger: instance_service.CreateStruct).
    // O webhook não se configura aqui — vai em /instance/connect.
    corpo: { name: nomeDaInstancia(lojaId), token: tokenDaInstancia(lojaId, cfg.segredo) },
  });
}

/** Sobe a sessão da instância. Precisa vir antes do QR: sem sessão aberta não
 * há o que parear. */
export async function abrirSessao(lojaId: string) {
  const cfg = config();
  if (!cfg) return { ok: false as const, erro: 'nao_configurado' };

  // Sem webhook a instância conecta, mas nenhuma mensagem chega ao sistema.
  // Pior: /instance/connect grava o webhookUrl recebido por cima do anterior,
  // então uma única chamada sem ele (localhost, Preview) apaga o webhook de
  // uma loja que já funcionava. Por isso recusa em vez de só avisar.
  if (!cfg.webhook) {
    console.error('EVOLUTION_WEBHOOK_URL ausente: conexão recusada para não apagar o webhook da instância.');
    return { ok: false as const, erro: 'sem_webhook' };
  }
  return chamar<{ jid?: string }>(rotas.conectar, {
    metodo: 'POST',
    apikey: tokenDaInstancia(lojaId, cfg.segredo),
    // READ_RECEIPT traz os tiques de entregue/lida do atendimento.
    corpo: { webhookUrl: cfg.webhook, subscribe: ['MESSAGE', 'READ_RECEIPT'] },
  });
}

/** Devolve a imagem do QR pronta para o atributo src, ou string vazia. */
export async function lerQrCode(lojaId: string): Promise<Resposta<string>> {
  const cfg = config();
  if (!cfg) return { ok: false, erro: 'nao_configurado' };

  const resposta = await chamar<QrBruto>(rotas.qr, { apikey: tokenDaInstancia(lojaId, cfg.segredo) });
  if (!resposta.ok) return resposta;

  const candidatos = [resposta.dados.qrcode, resposta.dados.code];
  return { ok: true, dados: candidatos.find(v => v?.startsWith('data:image')) ?? '' };
}

export async function lerStatus(lojaId: string): Promise<Resposta<EstadoInstancia>> {
  const cfg = config();
  if (!cfg) return { ok: false, erro: 'nao_configurado' };

  const resposta = await chamar<EstadoBruto>(rotas.status, { apikey: tokenDaInstancia(lojaId, cfg.segredo) });
  if (!resposta.ok) return resposta;

  const b = resposta.dados;
  // Conectado é o socket de pé; pareado com um celular é LoggedIn. Só os dois
  // juntos significam que a loja tem WhatsApp funcionando.
  const conectado = Boolean((b.Connected ?? b.connected) && (b.LoggedIn ?? b.loggedIn));
  return { ok: true, dados: { conectado, jid: b.Jid ?? b.jid ?? b.myJid ?? '', nome: b.Name ?? b.name ?? '' } };
}

/** O status nem sempre traz o JID. A listagem administrativa traz, e é o
 * único lugar de onde dá para tirar o número que o lojista vê na tela. */
export async function lerNumero(lojaId: string): Promise<string> {
  const cfg = config();
  if (!cfg) return '';

  const resposta = await chamar<unknown>('/instance/all', { apikey: cfg.chaveGlobal });
  if (!resposta.ok || !Array.isArray(resposta.dados)) return '';

  const nome = nomeDaInstancia(lojaId);
  const minha = (resposta.dados as { name?: string; jid?: string }[]).find(i => i.name === nome);
  return numeroDoJid(minha?.jid);
}

export async function encerrarSessao(lojaId: string) {
  const cfg = config();
  if (!cfg) return { ok: false as const, erro: 'nao_configurado' };
  return chamar<unknown>(rotas.logout, { metodo: 'DELETE', apikey: tokenDaInstancia(lojaId, cfg.segredo), corpo: {} });
}

/** '5511999999999@s.whatsapp.net' → '5511999999999'. O JID traz sufixo de
 * dispositivo em algumas respostas, daí o corte no ':' também. */
export function numeroDoJid(jid: string | undefined) {
  if (!jid) return '';
  return jid.split('@')[0].split(':')[0];
}

/** Contato de verdade é '...@s.whatsapp.net'. Grupo ('@g.us'), status
 * ('status@broadcast'), lista de transmissão e canal ('@newsletter') não são
 * conversa 1:1 — sem este filtro o status de um contato virava um "cliente"
 * chamado "status". '@lid' é o id anônimo do WhatsApp: sem o número real não
 * há como vincular ao contato, então também fica de fora aqui. */
export function ehConversaIndividual(jid: string | undefined) {
  return Boolean(jid?.endsWith('@s.whatsapp.net'));
}

/** O id da mensagem enviada vem em formatos diferentes conforme a versão da
 * Evolution. Procura nos lugares conhecidos; sem id, o eco do webhook ainda é
 * reconhecido pelo conteúdo (ver registrar_mensagem_whatsapp). */
function idDaMensagem(dados: unknown): string {
  const d = (dados ?? {}) as Record<string, unknown>;
  const aninhado = (obj: unknown, chave: string) => (obj && typeof obj === 'object' ? (obj as Record<string, unknown>)[chave] : undefined);
  const candidatos = [d.id, d.ID, d.messageId, d.MessageID, aninhado(d.key, 'id'), aninhado(d.Info, 'ID'), aninhado(d.info, 'id')];
  const achado = candidatos.find(c => typeof c === 'string' && c.length > 0);
  return typeof achado === 'string' ? achado : '';
}

/** Manda uma mensagem de texto pela instância da loja. Usado pela IA para
 * responder e pela caixa de entrada do dashboard. */
export async function enviarTexto(lojaId: string, numero: string, texto: string): Promise<Resposta<{ id: string }>> {
  const cfg = config();
  if (!cfg) return { ok: false as const, erro: 'nao_configurado' };

  const r = await chamar<unknown>(rotas.enviarTexto, {
    metodo: 'POST',
    apikey: tokenDaInstancia(lojaId, cfg.segredo),
    corpo: { number: numero, text: texto },
  });
  return r.ok ? { ok: true, dados: { id: idDaMensagem(r.dados) } } : r;
}
