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
    supabase.from('contatos').select('telefone').eq('id', contatoId).maybeSingle(),
    supabase
      .from('mensagens')
      .select('autor, conteudo')
      .eq('contato_id', contatoId)
      .order('criada_em', { ascending: false })
      .limit(HISTORICO_MAXIMO),
  ]);

  // Agente foi desativado entre o webhook e este processamento, ou a loja
  // nunca configurou um — a mensagem fica registrada, só não gera resposta.
  if (!agente?.ativo || !contato?.telefone) {
    await supabase.from('mensagens').update({ status: 'processada' }).eq('id', mensagemId);
    return;
  }

  const resultado = await gerarResposta(agente, (historico ?? []).reverse());

  if (!resultado.ok) {
    await recuar(supabase, mensagemId);
    return;
  }

  const envio = await enviarTexto(lojaId, contato.telefone, resultado.texto);
  if (!envio.ok) {
    await recuar(supabase, mensagemId);
    return;
  }

  await supabase.from('mensagens').insert({
    loja_id: lojaId,
    contato_id: contatoId,
    autor: 'agente',
    conteudo: resultado.texto,
    status: 'processada',
  });
  await supabase.from('mensagens').update({ status: 'processada' }).eq('id', mensagemId);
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
