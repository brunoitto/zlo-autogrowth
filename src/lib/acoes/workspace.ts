'use server';

import { revalidatePath } from 'next/cache';
import { clienteServidor } from '@/lib/supabase/server';
import { exigirLoja } from '@/lib/sessao';
import { enviarTexto } from '@/lib/evolution';
import { MAX_FOTOS, fuels, transmissions, vehicleStatus, type Agent, type Contact, type Entry, type Vehicle } from '@/components/workspace/data';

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

  const linha = {
    loja_id: loja.id,
    nome: contato.name.trim(),
    telefone: contato.phone,
    veiculo: contato.vehicle,
    valor: Number.isFinite(contato.value) ? contato.value : 0,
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
  const marca = veiculo.brand.trim();
  const modelo = veiculo.model.trim();
  const placa = veiculo.plate.replace(/[^a-z0-9]/gi, '').toUpperCase();
  const ano = Math.trunc(veiculo.yearMade);

  // As mesmas regras estão nos checks da tabela; repetir aqui troca o erro
  // genérico do banco por uma mensagem que o lojista entende.
  if (!marca || !modelo) return falha('Informe marca e modelo.');
  if (!(ano >= 1950 && ano <= 2100)) return falha('Ano de fabricação inválido.');
  if (veiculo.yearModel !== ano && veiculo.yearModel !== ano + 1) return falha('O ano-modelo deve ser o de fabricação ou o seguinte.');
  if (!(Number.isFinite(veiculo.km) && veiculo.km >= 0)) return falha('Quilometragem inválida.');
  if (!(Number.isFinite(veiculo.price) && veiculo.price >= 0)) return falha('Preço inválido.');
  if (placa && !/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placa)) return falha('Placa inválida. Use o formato ABC1D23 ou ABC1234.');
  if (!(veiculo.status in vehicleStatus) || !fuels.includes(veiculo.fuel) || !transmissions.includes(veiculo.transmission)) return falha('Revise os campos do veículo.');

  const pasta = `${loja.id}/${veiculo.id}/`;
  const fotos = [...new Set(veiculo.photos)];
  if (fotos.length > MAX_FOTOS) return falha(`Use no máximo ${MAX_FOTOS} fotos.`);
  if (fotos.some(f => !f.startsWith(pasta) || f.includes('..'))) return falha('Foto inválida. Envie a imagem novamente.');

  // Fotos que saíram da lista são apagadas do Storage depois que o banco
  // aceitar a gravação. A lista anterior vem do banco, não do navegador.
  const { data: anterior } = await supabase.from('veiculos').select('fotos').eq('id', veiculo.id).maybeSingle();

  const { error } = await supabase.from('veiculos').upsert({
    id: veiculo.id,
    loja_id: loja.id,
    marca: marca.slice(0, 60),
    modelo: modelo.slice(0, 80),
    versao: veiculo.version.trim().slice(0, 120),
    ano_fabricacao: ano,
    ano_modelo: veiculo.yearModel,
    km: Math.round(veiculo.km),
    preco: veiculo.price,
    cor: veiculo.color.trim().slice(0, 40),
    combustivel: veiculo.fuel,
    cambio: veiculo.transmission,
    placa,
    status: veiculo.status,
    descricao: veiculo.description.trim().slice(0, 4000),
    fotos,
  });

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

/** Responde o cliente pelo WhatsApp da loja. A linha é gravada antes do envio
 * para o eco do webhook ser reconhecido (ver registrar_mensagem_whatsapp), e
 * a IA pausa na conversa: um humano assumiu. Não revalida a página — a tela
 * recebe a mensagem pelo Realtime. */
export async function responderWhatsapp(contatoId: string, conteudo: string): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  const { loja, supabase } = await contexto();
  const texto = conteudo.trim().slice(0, 4000);
  if (!texto) return falha('Mensagem vazia.');

  const [{ data: contato }, { data: conexao }] = await Promise.all([
    supabase.from('contatos').select('telefone').eq('id', contatoId).maybeSingle(),
    supabase.from('conexoes').select('status').maybeSingle(),
  ]);
  if (!contato) return falha('Contato não encontrado.');
  if (!contato.telefone) return falha('Este contato não tem WhatsApp cadastrado.');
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
  return { ok: true, id: linha.id };
}

/** Pausa a IA numa conversa, ou devolve a conversa para ela. */
export async function definirIaConversa(contatoId: string, pausada: boolean): Promise<Resultado> {
  const { supabase } = await contexto();
  const { error } = await supabase.from('contatos').update({ ia_pausada: pausada }).eq('id', contatoId);
  if (error) return falhaDoBanco(error, 'alterar a IA da conversa');
  return ok;
}

export async function salvarAgente(agente: Agent): Promise<Resultado> {
  const { loja, supabase } = await contexto();
  // O check do banco recusaria de qualquer forma; aqui a mensagem é clara.
  if (agente.enabled && !agente.released) return falha('O agente ainda não foi liberado pela ZLO.');
  const { error } = await supabase.from('agentes').update({
    nome: agente.name,
    loja_nome: agente.store,
    tom: agente.tone,
    instrucoes: agente.instructions,
    saudacao: agente.greeting,
    transferencia: agente.handoff,
    horarios: agente.hours,
    ativo: agente.enabled,
  }).eq('loja_id', loja.id);

  if (error) return falhaDoBanco(error, 'salvar o agente');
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
