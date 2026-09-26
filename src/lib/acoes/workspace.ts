'use server';

import { revalidatePath } from 'next/cache';
import { clienteServidor } from '@/lib/supabase/server';
import { exigirLoja } from '@/lib/sessao';
import { assinarMensagem, nomeAssinatura } from '@/lib/assinatura-atendimento';
import { enviarTexto } from '@/lib/evolution';
import { normalizarVeiculo } from '@/lib/veiculos';
import { responderPainel } from '@/lib/assistente';
import { MAX_FOTOS, categoriasSolicitacao, paraSolicitacao, type Solicitacao, type Contact, type Entry, type Vehicle } from '@/components/workspace/data';

export type Colecao = 'memoria' | 'evento' | 'post' | 'equipe';
export type Resultado = { ok: true } | { ok: false; erro: string };

const ok: Resultado = { ok: true };
const falha = (erro: string) => ({ ok: false as const, erro });

/** A mensagem do Postgres carrega nome de tabela, de coluna e de constraint —
 * material de reconhecimento para quem sonda o sistema. O usuário recebe texto
 * genérico e o original fica no log do servidor. */
function falhaDoBanco(error: { message: string }, acao: string) {
  console.error(`Falha ao ${acao}:`, error.message);
  return falha('Não foi possível salvar agora. Tente novamente.');
}

/** O loja_id sempre vem da sessão, nunca do payload do cliente.
 * O WITH CHECK do RLS já barraria um id forjado, mas não depender disso
 * mantém a garantia em dois lugares. */
async function contexto() {
  const loja = await exigirLoja();
  const supabase = await clienteServidor();
  return { loja, supabase };
}

function atualizarPainel() {
  revalidatePath('/dashboard', 'layout');
}

export async function salvarContato(contato: Contact): Promise<Resultado> {
  const { loja, supabase } = await contexto();
  if (contato.name.trim().length < 2) return falha('Informe o nome do contato.');
  if (contato.downPayment != null && (!Number.isFinite(contato.downPayment) || contato.downPayment < 0 || contato.downPayment > 9999999999.99)) return falha('Informe um valor de entrada válido.');
  if (contato.hasTradeIn != null && typeof contato.hasTradeIn !== 'boolean') return falha('Informe se há veículo na troca.');
  if (contato.tradeInVehicle !== undefined && (typeof contato.tradeInVehicle !== 'string' || contato.tradeInVehicle.length > 160)) return falha('Descreva o veículo de entrada em até 160 caracteres.');

  const linha = {
    loja_id: loja.id,
    nome: contato.name.trim(),
    telefone: contato.phone,
    veiculo: contato.vehicle,
    valor: Number.isFinite(contato.value) ? contato.value : 0,
    ...(contato.hasTradeIn !== undefined ? { tem_veiculo_troca: contato.hasTradeIn, veiculo_troca: contato.hasTradeIn ? (contato.tradeInVehicle ?? '').trim() : '' } : {}),
    ...(contato.downPayment !== undefined ? { valor_entrada: contato.downPayment } : {}),
    origem: contato.source,
    etapa: contato.stage,
    responsavel: contato.owner,
    notas: contato.notes,
  };

  // O cliente gera o UUID, então upsert cobre criação e edição no mesmo
  // caminho. Se o id pertencer a outra loja, o RLS bloqueia e nada acontece.
  const { error } = await supabase.from('contatos').upsert({ ...linha, id: contato.id });

  if (error) return falhaDoBanco(error, 'salvar o contato');
  atualizarPainel();
  return ok;
}

export async function moverContato(id: string, etapa: string): Promise<Resultado> {
  const { supabase } = await contexto();
  const { error } = await supabase.from('contatos').update({ etapa }).eq('id', id);
  if (error) return falhaDoBanco(error, 'mover o contato');
  atualizarPainel();
  return ok;
}

export async function removerContato(id: string): Promise<Resultado> {
  const { supabase } = await contexto();
  const { error } = await supabase.from('contatos').delete().eq('id', id);
  if (error) return falhaDoBanco(error, 'remover o contato');
  atualizarPainel();
  return ok;
}

export async function salvarVeiculo(veiculo: Vehicle): Promise<Resultado> {
  const { loja, supabase } = await contexto();
  const campos = normalizarVeiculo({
    marca: veiculo.brand, modelo: veiculo.model, versao: veiculo.version, ano_fabricacao: veiculo.yearMade, ano_modelo: veiculo.yearModel,
    km: veiculo.km, preco: veiculo.price, cor: veiculo.color, combustivel: veiculo.fuel, cambio: veiculo.transmission,
    placa: veiculo.plate, status: veiculo.status, descricao: veiculo.description,
  });
  if (!campos.ok) return falha(campos.erro);

  const pasta = `${loja.id}/${veiculo.id}/`;
  const fotos = [...new Set(veiculo.photos)];
  if (fotos.length > MAX_FOTOS) return falha(`Use no máximo ${MAX_FOTOS} fotos.`);
  if (fotos.some(f => !f.startsWith(pasta) || f.includes('..'))) return falha('Foto inválida. Envie a imagem novamente.');

  // Fotos que saíram da lista são apagadas do Storage depois que o banco
  // aceitar a gravação. A lista anterior vem do banco, não do navegador.
  const { data: anterior } = await supabase.from('veiculos').select('fotos').eq('id', veiculo.id).maybeSingle();

  const { error } = await supabase.from('veiculos').upsert({ ...campos.linha, id: veiculo.id, loja_id: loja.id, fotos });

  // 23505: índice único de placa por loja.
  if (error?.code === '23505') return falha('Já existe um veículo com esta placa no estoque.');
  if (error) return falhaDoBanco(error, 'salvar o veículo');

  const removidas = (anterior?.fotos ?? []).filter(f => !fotos.includes(f));
  if (removidas.length) {
    const { error: erroStorage } = await supabase.storage.from('veiculos').remove(removidas);
    // O veículo já foi salvo; um arquivo que sobrou no bucket não justifica
    // mostrar erro ao lojista.
    if (erroStorage) console.error('Falha ao apagar fotos antigas:', erroStorage.message);
  }

  atualizarPainel();
  return ok;
}

export async function removerVeiculo(id: string): Promise<Resultado> {
  const { loja, supabase } = await contexto();
  const { error } = await supabase.from('veiculos').delete().eq('id', id);
  if (error) return falhaDoBanco(error, 'remover o veículo');

  // Lista a pasta em vez de confiar na coluna: pega também fotos enviadas e
  // nunca salvas no cadastro. O RLS do Storage limita à pasta da loja.
  const pasta = `${loja.id}/${id}`;
  const { data: arquivos } = await supabase.storage.from('veiculos').list(pasta, { limit: 100 });
  if (arquivos?.length) {
    const { error: erroStorage } = await supabase.storage.from('veiculos').remove(arquivos.map(a => `${pasta}/${a.name}`));
    if (erroStorage) console.error('Falha ao apagar fotos do veículo:', erroStorage.message);
  }
  atualizarPainel();
  return ok;
}

export async function salvarRegistro(colecao: Colecao, entrada: Entry): Promise<Resultado> {
  const { loja, supabase } = await contexto();
  if (!entrada.title.trim()) return falha('Informe um título.');

  const linha = {
    loja_id: loja.id,
    colecao,
    titulo: entrada.title.trim(),
    conteudo: entrada.content,
    data: entrada.date || null,
    tipo: entrada.type,
  };

  const { error } = await supabase.from('registros').upsert({ ...linha, id: entrada.id });

  if (error) return falhaDoBanco(error, 'salvar o registro');
  atualizarPainel();
  return ok;
}

export async function removerRegistro(id: string): Promise<Resultado> {
  const { supabase } = await contexto();
  const { error } = await supabase.from('registros').delete().eq('id', id);
  if (error) return falhaDoBanco(error, 'remover o registro');
  atualizarPainel();
  return ok;
}

export async function atribuirResponsavelContato(contatoId: string, nome: string): Promise<Resultado> {
  const { loja, supabase } = await contexto();
  if (typeof nome !== 'string') return falha('Responsável inválido.');
  if (nome) {
    const { data: equipe, error } = await supabase.from('registros').select('id').eq('loja_id', loja.id).eq('colecao', 'equipe').eq('titulo', nome).limit(1);
    if (error || !equipe?.length) return falha('Selecione uma pessoa cadastrada em Equipes.');
  }
  const { data, error } = await supabase.from('contatos').update({ responsavel: nome }).eq('loja_id', loja.id).eq('id', contatoId).select('id').single();
  if (error || !data) return falha('Não foi possível atribuir o responsável.');
  return ok;
}

/** Responde o cliente pelo WhatsApp da loja. A linha é gravada antes do envio
 * para o eco do webhook ser reconhecido (ver registrar_mensagem_whatsapp), e
 * a IA pausa na conversa: um humano assumiu. Não revalida a página — a tela
 * recebe a mensagem pelo Realtime. */
export async function responderWhatsapp(contatoId: string, conteudo: string): Promise<{ ok: true; id: string; conteudo: string } | { ok: false; erro: string }> {
  const { loja, supabase } = await contexto();
  if (typeof conteudo !== 'string' || !conteudo.trim() || conteudo.length > 4000) return falha('Informe uma mensagem de até 4.000 caracteres.');

  const [{ data: contato }, { data: conexao }] = await Promise.all([
    supabase.from('contatos').select('telefone, responsavel').eq('loja_id', loja.id).eq('id', contatoId).maybeSingle(),
    supabase.from('conexoes').select('status').maybeSingle(),
  ]);
  if (!contato) return falha('Contato não encontrado.');
  if (!contato.telefone) return falha('Este contato não tem WhatsApp cadastrado.');
  const { data: equipe, error: erroEquipe } = await supabase.from('registros').select('id').eq('loja_id', loja.id).eq('colecao', 'equipe').eq('titulo', contato.responsavel).limit(1);
  if (erroEquipe || !equipe?.length || !nomeAssinatura(contato.responsavel)) return falha('Selecione um responsável cadastrado em Equipes antes de enviar.');
  const texto = assinarMensagem(contato.responsavel, conteudo);
  if (conexao?.status !== 'conectado') return falha('Conecte o WhatsApp da loja em Conexões para responder.');

  const { data: linha, error } = await supabase.from('mensagens')
    .insert({ loja_id: loja.id, contato_id: contatoId, autor: 'loja', conteudo: texto, status: 'processada' })
    .select('id').single();
  if (error || !linha) return falhaDoBanco(error ?? { message: 'sem linha' }, 'registrar a mensagem');

  const envio = await enviarTexto(loja.id, contato.telefone, texto);
  if (!envio.ok) {
    // Fica na conversa marcada como não enviada, para o vendedor ver e tentar de novo.
    await supabase.from('mensagens').update({ status: 'falhou' }).eq('id', linha.id);
    return falha('O WhatsApp não aceitou a mensagem. Confira a conexão e tente de novo.');
  }

  await Promise.all([
    envio.dados.id ? supabase.from('mensagens').update({ external_message_id: envio.dados.id }).eq('id', linha.id).is('external_message_id', null) : null,
    supabase.from('contatos').update({ ia_pausada: true }).eq('id', contatoId).eq('ia_pausada', false),
  ]);
  return { ok: true, id: linha.id, conteudo: texto };
}

/** Pausa a IA numa conversa, ou devolve a conversa para ela. */
export async function definirIaConversa(contatoId: string, pausada: boolean): Promise<Resultado> {
  const { supabase } = await contexto();
  const { error } = await supabase.from('contatos').update({ ia_pausada: pausada }).eq('id', contatoId);
  if (error) return falhaDoBanco(error, 'alterar a IA da conversa');
  return ok;
}

export async function definirAgenteAtivo(ativo: boolean): Promise<Resultado> {
  if (typeof ativo !== 'boolean') return falha('Informe se o agente deve estar ativo.');
  const { loja, supabase } = await contexto();
  const { data: agente, error: erroLeitura } = await supabase.from('agentes')
    .select('liberado').eq('loja_id', loja.id).maybeSingle();
  if (erroLeitura) return falhaDoBanco(erroLeitura, 'consultar o agente');
  if (!agente) return falha('O agente desta loja ainda não está disponível.');
  if (ativo && !agente.liberado) return falha('O agente ainda não foi liberado pela ZLO.');

  // Somente o estado de ativação pode vir do workspace. As regras de loja
  // ativa, liberação e papel do usuário também são garantidas no banco.
  const { data: atualizado, error } = await supabase.from('agentes')
    .update({ ativo }).eq('loja_id', loja.id).select('loja_id').maybeSingle();
  if (error?.message.includes('agente_intervalo_ativacao')) {
    atualizarPainel();
    return falha('Aguarde 5 minutos desde a última alteração para ativar ou desativar o agente novamente.');
  }
  if (error) return falhaDoBanco(error, 'alterar o estado do agente');
  if (!atualizado) return falha('Você não tem permissão para ativar ou desativar este agente.');
  atualizarPainel();
  return ok;
}

export async function salvarConfiguracoes(nome: string, email: string, timezone: string): Promise<Resultado> {
  const { loja, supabase } = await contexto();
  if (nome.trim().length < 2) return falha('Informe o nome da loja.');

  const { error } = await supabase.from('lojas')
    .update({ nome: nome.trim(), email, timezone })
    .eq('id', loja.id);

  if (error) return falhaDoBanco(error, 'salvar as configurações');
  atualizarPainel();
  return ok;
}

/** Pergunta à Assistente ZLO do painel. O histórico da conversa fica no
 * navegador e vem junto em cada pergunta — é limitado e truncado aqui, já que
 * cada caractere vira token pago. */
export async function perguntarAssistente(historico: { role: string; content: string }[]): Promise<{ ok: true; texto: string } | { ok: false; erro: string }> {
  const loja = await exigirLoja();
  if (!Array.isArray(historico) || !historico.length) return falha('Escreva uma pergunta.');
  const turnos = historico.slice(-20).map(m => ({
    autor: m?.role === 'user' ? 'usuario' : 'assistente',
    conteudo: String(m?.content ?? '').slice(0, 4000),
  }));
  if (turnos[turnos.length - 1].autor !== 'usuario' || !turnos[turnos.length - 1].conteudo.trim()) return falha('Escreva uma pergunta.');
  return responderPainel(loja.id, loja.email || 'a equipe', turnos);
}

/** Abre uma solicitação para a equipe da ZLO. Status, resposta e prazo são do
 * banco: o insert só aceita os campos do formulário. */
export async function abrirSolicitacao(categoria: string, titulo: string, descricao: string, urgente: boolean): Promise<{ ok: true; solicitacao: Solicitacao } | { ok: false; erro: string }> {
  const { loja, supabase } = await contexto();
  if (!(categoria in categoriasSolicitacao)) return falha('Escolha o assunto.');
  if (titulo.trim().length < 3) return falha('Dê um título curto para o pedido.');
  if (!descricao.trim()) return falha('Descreva o que você precisa.');

  const { data, error } = await supabase.from('solicitacoes').insert({
    loja_id: loja.id, categoria, titulo: titulo.trim().slice(0, 120), descricao: descricao.trim().slice(0, 4000),
    prioridade: urgente ? 'urgente' : 'normal',
  }).select('*').single();

  if (error) return falhaDoBanco(error, 'abrir a solicitação');
  return { ok: true, solicitacao: paraSolicitacao(data) };
}
