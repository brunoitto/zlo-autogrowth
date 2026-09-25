/** Chamada ao provedor de IA que responde pelo WhatsApp da loja. Código de
 * servidor: a OPENAI_API_KEY é paga por uso e por toda a plataforma — não
 * pode chegar ao navegador. Mesmo guarda de src/lib/evolution.ts. */
if (typeof window !== 'undefined') {
  throw new Error('src/lib/ia.ts é código de servidor e não pode ser importado no cliente.');
}

import type { Tables } from '@/lib/supabase/types';
import { MODELO_PADRAO, aceitaTemperatura, idNaOpenAI } from '@/lib/modelos';

export type Agente = Tables<'agentes'>;
export type MensagemHistorico = { autor: string; conteudo: string };

function config() {
  const chave = process.env.OPENAI_API_KEY;
  return chave ? { chave } : null;
}

export const iaConfigurada = () => config() !== null;

/** Monta o prompt de sistema a partir da configuração que o lojista fez em
 * "Agentes de IA". Nada aqui é inventado: se o campo está vazio, a instrução
 * correspondente não aparece — a IA não recebe uma diretriz fantasma. */
function promptDeSistema(agente: Agente) {
  const linhas = [
    `Você é ${agente.nome || 'o assistente virtual'} da loja ${agente.loja_nome || ''}.`,
    agente.tom && `Tom de voz: ${agente.tom}.`,
    agente.instrucoes && `Instruções: ${agente.instrucoes}`,
    agente.horarios && `Horário de atendimento: ${agente.horarios}.`,
    agente.transferencia && `Transfira para uma pessoa quando: ${agente.transferencia}`,
    'Responda em português do Brasil, em poucas frases, como numa conversa de WhatsApp. Nunca invente preço, estoque ou condição de financiamento que não foi informada.',
  ];
  return linhas.filter(Boolean).join('\n');
}

export type Uso = { modelo: string; entrada: number; saida: number };
export type Resposta = { ok: true; texto: string; uso: Uso } | { ok: false; erro: string; uso?: Uso };

/** Gera a resposta da IA para a mensagem mais recente do cliente, usando o
 * histórico da conversa como contexto. `historico` já vem em ordem
 * cronológica, mais antiga primeiro. */
export async function gerarResposta(agente: Agente, historico: MensagemHistorico[]): Promise<Resposta> {
  const cfg = config();
  if (!cfg) return { ok: false, erro: 'nao_configurado' };

  const mensagens = [
    { role: 'system', content: promptDeSistema(agente) },
    ...historico.map(m => ({ role: m.autor === 'cliente' ? 'user' as const : 'assistant' as const, content: m.conteudo })),
  ];

  const modelo = agente.model || MODELO_PADRAO;
  let resposta: Response;
  try {
    resposta = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: idNaOpenAI(modelo),
        ...(aceitaTemperatura(modelo) && { temperature: agente.temperature ?? 0.7 }),
        messages: mensagens,
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (erro) {
    console.error('OpenAI: sem resposta —', erro);
    return { ok: false, erro: 'indisponivel' };
  }

  const json = await resposta.json().catch(() => null);
  if (!resposta.ok || !json) {
    console.error(`OpenAI: ${resposta.status} —`, json?.error?.message ?? 'resposta inválida');
    return { ok: false, erro: 'falha' };
  }

  // A API cobra os tokens mesmo quando a resposta vem vazia: o uso volta nos
  // dois casos para entrar no gasto da loja.
  const uso = { modelo, entrada: json.usage?.prompt_tokens ?? 0, saida: json.usage?.completion_tokens ?? 0 };
  const texto = json.choices?.[0]?.message?.content?.trim();
  if (!texto) return { ok: false, erro: 'resposta_vazia', uso };
  return { ok: true, texto, uso };
}
