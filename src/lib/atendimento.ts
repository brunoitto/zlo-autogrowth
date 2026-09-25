/** Processa uma mensagem pendente: busca o agente e o histórico, chama a IA,
 * envia a resposta pela Evolution e atualiza o status. Roda depois da
 * resposta ao webhook (via `after`) ou pelo cron de retomada — nunca dentro
 * do tempo de resposta ao webhook. Código de servidor: usa a service_role
 * key por baixo (clienteServico), então nunca pode ser importado no cliente. */
if (typeof window !== 'undefined') {
  throw new Error('src/lib/atendimento.ts é código de servidor e não pode ser importado no cliente.');
}

import { clienteServico } from '@/lib/supabase/servico';
import { enviarTexto } from '@/lib/evolution';
import { gerarResposta } from '@/lib/ia';

const MAXIMO_TENTATIVAS = 3;
const HISTORICO_MAXIMO = 20;

export async function processarMensagemPendente(lojaId: string, contatoId: string, mensagemId: string) {
  const supabase = clienteServico();
  if (!supabase) return; // SUPABASE_SERVICE_ROLE_KEY ausente — nada a fazer

  const [{ data: agente }, { data: contato }, { data: historico }] = await Promise.all([
    supabase.from('agentes').select('*').eq('loja_id', lojaId).maybeSingle(),
    supabase.from('contatos').select('telefone, ia_pausada').eq('id', contatoId).maybeSingle(),
    supabase
      .from('mensagens')
      .select('autor, conteudo, tipo')
      .eq('contato_id', contatoId)
      .order('criada_em', { ascending: false })
      .limit(HISTORICO_MAXIMO),
  ]);

  // Agente foi desativado entre o webhook e este processamento, a loja nunca
  // configurou um, ou um vendedor assumiu esta conversa — a mensagem fica
  // registrada, só não gera resposta.
  if (!agente?.ativo || !contato?.telefone || contato.ia_pausada) {
    await supabase.from('mensagens').update({ status: 'processada' }).eq('id', mensagemId);
    return;
  }

  // Liberação do admin, loja ativa e gasto do mês abaixo do limite. Bloqueada,
  // a mensagem fica registrada sem resposta — como com o agente desligado.
  const { data: permissao, error: erroPermissao } = await supabase.rpc('agente_pode_responder', { p_loja: lojaId });
  const situacao = permissao?.[0];
  if (erroPermissao) {
    console.error('Atendimento: falha ao conferir o limite —', erroPermissao.message);
    await recuar(supabase, mensagemId);
    return;
  }
  if (!situacao?.pode) {
    console.warn(`Atendimento: loja ${lojaId} sem resposta da IA — ${situacao?.motivo ?? 'sem agente'}.`);
    await supabase.from('mensagens').update({ status: 'processada' }).eq('id', mensagemId);
    return;
  }

  const conversa = (historico ?? []).reverse().map(m => ({ autor: m.autor, conteudo: paraIA(m.tipo, m.conteudo) }));
  const resultado = await gerarResposta(agente, conversa);

  if (resultado.uso) {
    const { error } = await supabase.rpc('registrar_uso_ia_servidor', {
      p_loja: lojaId, p_origem: 'agente', p_modelo: resultado.uso.modelo,
      p_tokens_entrada: resultado.uso.entrada, p_tokens_saida: resultado.uso.saida,
    });
    if (error) console.error('Atendimento: falha ao registrar uso —', error.message);
  }

  if (!resultado.ok) {
    await recuar(supabase, mensagemId);
    return;
  }

  // Grava antes de enviar: quando o WhatsApp devolve o eco da mensagem, o
  // webhook precisa achar esta linha para não registrá-la como "da loja".
  const { data: resposta } = await supabase.from('mensagens').insert({
    loja_id: lojaId,
    contato_id: contatoId,
    autor: 'agente',
    conteudo: resultado.texto,
    status: 'processada',
  }).select('id').single();

  const envio = await enviarTexto(lojaId, contato.telefone, resultado.texto);
  if (!envio.ok) {
    if (resposta) await supabase.from('mensagens').delete().eq('id', resposta.id);
    await recuar(supabase, mensagemId);
    return;
  }

  if (resposta && envio.dados.id) {
    await supabase.from('mensagens').update({ external_message_id: envio.dados.id }).eq('id', resposta.id).is('external_message_id', null);
  }
  await supabase.from('mensagens').update({ status: 'processada' }).eq('id', mensagemId);
}

/** Mídia ainda não é baixada: a IA recebe a descrição do que chegou. */
const ROTULO_MIDIA: Record<string, string> = {
  audio: 'um áudio', imagem: 'uma foto', video: 'um vídeo', documento: 'um documento',
  figurinha: 'uma figurinha', localizacao: 'uma localização', contato: 'um contato',
};
function paraIA(tipo: string, conteudo: string) {
  if (tipo === 'texto' || !ROTULO_MIDIA[tipo]) return conteudo;
  return `[Enviou ${ROTULO_MIDIA[tipo]}${conteudo ? `: ${conteudo}` : ''}]`;
}

/** Falha na IA ou no envio: volta para 'pendente' pro cron tentar de novo,
 * até o limite — depois disso vira 'falhou' e espera atenção humana. */
async function recuar(supabase: NonNullable<ReturnType<typeof clienteServico>>, mensagemId: string) {
  const { data } = await supabase.from('mensagens').select('tentativas').eq('id', mensagemId).maybeSingle();
  const tentativas = (data?.tentativas ?? 0) + 1;
  await supabase
    .from('mensagens')
    .update({ tentativas, status: tentativas >= MAXIMO_TENTATIVAS ? 'falhou' : 'pendente' })
    .eq('id', mensagemId);
}
