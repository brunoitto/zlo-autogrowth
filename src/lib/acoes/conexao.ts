'use server';

import { revalidatePath } from 'next/cache';
import { clienteServidor } from '@/lib/supabase/server';
import { exigirLoja } from '@/lib/sessao';
import {
  abrirSessao,
  criarInstancia,
  encerrarSessao,
  evolutionConfigurada,
  lerNumero,
  lerQrCode,
  lerStatus,
  numeroDoJid,
} from '@/lib/evolution';

export type StatusConexao = 'desconectado' | 'aguardando_qr' | 'conectado';
export type EstadoConexao = { status: StatusConexao; numero: string; qr: string };
export type RespostaConexao = { ok: true; estado: EstadoConexao } | { ok: false; erro: string };

const falha = (erro: string): RespostaConexao => ({ ok: false, erro });

/** Conectar e desconectar o WhatsApp é decisão de infraestrutura da loja, não
 * de operação diária. O RLS já recusaria o UPDATE de um atendente; a checagem
 * aqui existe para ele receber uma mensagem clara em vez de um erro de banco. */
async function contextoDeGestao() {
  const loja = await exigirLoja();
  if (!['dono', 'gestor'].includes(loja.papel)) return null;
  return loja;
}

/** Grava o estado observado na Evolution. O banco é espelho, nunca fonte da
 * verdade: quem sabe se o WhatsApp está pareado é a Evolution. */
async function gravar(lojaId: string, estado: EstadoConexao) {
  const supabase = await clienteServidor();
  const { error } = await supabase
    .from('conexoes')
    .update({
      status: estado.status,
      numero: estado.numero,
      conectado_em: estado.status === 'conectado' ? new Date().toISOString() : null,
    })
    .eq('loja_id', lojaId);

  if (error) console.error('Falha ao gravar o estado da conexão:', error.message);
}

/** Inicia o pareamento: garante a instância, sobe a sessão e devolve o QR.
 * Se o WhatsApp já estiver pareado, devolve 'conectado' e não há QR. */
export async function conectarWhatsapp(): Promise<RespostaConexao> {
  const loja = await contextoDeGestao();
  if (!loja) return falha('Apenas o dono ou um gestor pode conectar o WhatsApp.');
  if (!evolutionConfigurada()) return falha('A integração com o WhatsApp ainda não foi configurada no servidor.');

  // A criação falha quando a instância já existe, que é o caso normal a partir
  // da segunda vez. O erro real aparece adiante, ao abrir a sessão.
  await criarInstancia(loja.id);

  const sessao = await abrirSessao(loja.id);
  if (!sessao.ok && sessao.erro === 'sem_webhook') {
    return falha('O recebimento de mensagens não está configurado neste ambiente. Conecte pelo endereço oficial do painel.');
  }
  if (!sessao.ok && sessao.erro === 'indisponivel') {
    return falha('Não foi possível falar com o servidor de WhatsApp. Tente novamente em instantes.');
  }
  // 401 aqui quer dizer que a instância já existe, mas foi criada com outro
  // EVOLUTION_TOKEN_SECRET (tipicamente um `npm run dev` local). Deste
  // ambiente ela nunca vai responder; sem esta checagem o lojista via só
  // "não devolveu o QR Code". O conserto é apagar a instância na Evolution.
  if (!sessao.ok && sessao.status === 401) {
    console.error(`Instância da loja ${loja.id} recusou o token (401): criada com outro EVOLUTION_TOKEN_SECRET.`);
    return falha('A conexão desta loja foi criada em outro ambiente e não pode ser usada aqui. Fale com o suporte da ZLO para liberar um novo pareamento.');
  }

  const estadoAtual = await lerStatus(loja.id);
  if (estadoAtual.ok && estadoAtual.dados.conectado) {
    const estado: EstadoConexao = {
      status: 'conectado',
      numero: numeroDoJid(estadoAtual.dados.jid) || (await lerNumero(loja.id)),
      qr: '',
    };
    await gravar(loja.id, estado);
    revalidatePath('/dashboard', 'layout');
    return { ok: true, estado };
  }

  const qr = await lerQrCode(loja.id);
  const imagem = qr.ok ? qr.dados : '';
  if (!imagem) return falha('O servidor de WhatsApp não devolveu o QR Code. Tente novamente em instantes.');

  const estado: EstadoConexao = { status: 'aguardando_qr', numero: '', qr: imagem };
  await gravar(loja.id, { ...estado, qr: '' });
  return { ok: true, estado };
}

/** Consultada em intervalo pela tela enquanto o QR está aberto. Não
 * revalida o painel a cada chamada — só quando o estado muda de fato. */
export async function statusWhatsapp(): Promise<RespostaConexao> {
  const loja = await exigirLoja();
  if (!evolutionConfigurada()) return falha('A integração com o WhatsApp ainda não foi configurada no servidor.');

  const atual = await lerStatus(loja.id);
  if (!atual.ok) return falha('Não foi possível consultar o status agora.');

  const conectado = atual.dados.conectado;
  const estado: EstadoConexao = {
    status: conectado ? 'conectado' : 'aguardando_qr',
    numero: conectado ? numeroDoJid(atual.dados.jid) || (await lerNumero(loja.id)) : '',
    qr: '',
  };

  if (conectado && ['dono', 'gestor'].includes(loja.papel)) {
    await gravar(loja.id, estado);
    revalidatePath('/dashboard', 'layout');
  }

  return { ok: true, estado };
}

export async function desconectarWhatsapp(): Promise<RespostaConexao> {
  const loja = await contextoDeGestao();
  if (!loja) return falha('Apenas o dono ou um gestor pode desconectar o WhatsApp.');
  if (!evolutionConfigurada()) return falha('A integração com o WhatsApp ainda não foi configurada no servidor.');

  const saida = await encerrarSessao(loja.id);
  if (!saida.ok && saida.erro === 'indisponivel') {
    return falha('Não foi possível falar com o servidor de WhatsApp. Tente novamente em instantes.');
  }

  const estado: EstadoConexao = { status: 'desconectado', numero: '', qr: '' };
  await gravar(loja.id, estado);
  revalidatePath('/dashboard', 'layout');
  return { ok: true, estado };
}
