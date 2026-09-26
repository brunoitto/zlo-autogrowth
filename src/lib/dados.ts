import { clienteServidor } from './supabase/server';
import { paraContato, paraMensagem, paraSolicitacao, type Conexao, type Entry, type Message, type State, type Vehicle, type VehicleStatus } from '@/components/workspace/data';
import type { Loja } from './sessao';
import { paraArquivo, paraEntrevista } from './conhecimento';

const MENSAGENS_MAXIMO = 3000;

type LinhaRegistro = { id: string; colecao: string; titulo: string; conteudo: string; data: string | null; tipo: string };

/** O check da coluna já restringe os valores no banco, mas o tipo gerado do
 * Supabase devolve `string`. Reduzir aqui evita espalhar cast pela tela. */
const paraStatus = (valor: string | undefined): Conexao['status'] =>
  valor === 'conectado' || valor === 'aguardando_qr' ? valor : 'desconectado';

const paraStatusVeiculo = (valor: string): VehicleStatus =>
  valor === 'reservado' || valor === 'vendido' ? valor : 'disponivel';

const paraEntrada = (linha: LinhaRegistro): Entry => ({
  id: linha.id,
  title: linha.titulo,
  content: linha.conteudo,
  date: linha.data ?? '',
  type: linha.tipo,
});

/** Monta o State do workspace a partir do banco.
 * Não recebe loja_id por parâmetro de propósito: o RLS já restringe cada
 * consulta à loja da sessão, então não há filtro para esquecer. */
export async function carregarWorkspace(loja: Loja): Promise<State> {
  const supabase = await clienteServidor();

  const [contatos, registros, mensagens, agente, conexao, veiculos, numerosAssistente, solicitacoes, conhecimento, entrevista] = await Promise.all([
    supabase.from('contatos').select('*').order('criado_em', { ascending: true }),
    supabase.from('registros').select('*').order('criado_em', { ascending: true }),
    // As mais recentes primeiro, com teto: uma loja com anos de conversa não
    // pode carregar tudo a cada abertura do painel.
    supabase.from('mensagens').select('id, contato_id, autor, conteudo, tipo, status, entrega, criada_em').order('criada_em', { ascending: false }).limit(MENSAGENS_MAXIMO),
    supabase.from('agentes').select('*').maybeSingle(),
    supabase.from('conexoes').select('*').maybeSingle(),
    supabase.from('veiculos').select('*').order('criado_em', { ascending: false }),
    supabase.from('numeros_assistente').select('id, nome, telefone, pode_alterar').order('criado_em', { ascending: true }),
    supabase.from('solicitacoes').select('*').order('criado_em', { ascending: false }).limit(200),
    // O RLS já esconde os arquivos de nível interno.
    supabase.from('conhecimento').select('id, caminho, conteudo, nivel, origem, atualizado_em').order('caminho'),
    supabase.from('entrevistas').select('respostas, conversa, status, enviada_em, gerada_em').maybeSingle(),
  ]);

  const linhas = (registros.data ?? []) as LinhaRegistro[];
  const porColecao = (colecao: string) => linhas.filter(l => l.colecao === colecao).map(paraEntrada);

  const conversas: Record<string, Message[]> = {};
  for (const m of (mensagens.data ?? []).reverse()) (conversas[m.contato_id] ??= []).push(paraMensagem(m));

  return {
    lojaId: loja.id,
    role: loja.papel,
    requests: (solicitacoes.data ?? []).map(paraSolicitacao),
    knowledge: (conhecimento.data ?? []).map(paraArquivo),
    interview: paraEntrevista(entrevista.data ?? null),
    assistantNumbers: (numerosAssistente.data ?? []).map(n => ({ id: n.id, name: n.nome, phone: n.telefone, canEdit: n.pode_alterar })),
    vehicles: (veiculos.data ?? []).map((v): Vehicle => ({
      id: v.id,
      brand: v.marca,
      model: v.modelo,
      version: v.versao,
      yearMade: v.ano_fabricacao,
      yearModel: v.ano_modelo,
      km: v.km,
      price: Number(v.preco),
      color: v.cor,
      fuel: v.combustivel,
      transmission: v.cambio,
      plate: v.placa,
      status: paraStatusVeiculo(v.status),
      description: v.descricao,
      photos: v.fotos ?? [],
    })),
    contacts: (contatos.data ?? []).map(paraContato),
    memories: porColecao('memoria'),
    events: porColecao('evento'),
    posts: porColecao('post'),
    team: porColecao('equipe'),
    messages: conversas,
    agent: {
      name: agente.data?.nome ?? 'ZLO Assist',
      store: agente.data?.loja_nome || loja.nome,
      tone: agente.data?.tom ?? '',
      instructions: agente.data?.instrucoes ?? '',
      greeting: agente.data?.saudacao ?? '',
      handoff: agente.data?.transferencia ?? '',
      hours: agente.data?.horarios ?? '',
      enabled: agente.data?.ativo ?? false,
      activationChangedAt: agente.data?.ativacao_alterada_em ?? null,
      released: agente.data?.liberado ?? false,
    },
    settings: { store: loja.nome, email: loja.email ?? '', timezone: loja.timezone },
    evolution: {
      instance: conexao.data?.instancia ?? '',
      status: paraStatus(conexao.data?.status),
      numero: conexao.data?.numero ?? '',
    },
  };
}
