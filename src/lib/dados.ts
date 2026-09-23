import { clienteServidor } from './supabase/server';
import type { Conexao, Contact, Entry, State, Vehicle, VehicleStatus } from '@/components/workspace/data';
import type { Loja } from './sessao';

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

  const [contatos, registros, mensagens, agente, conexao, veiculos] = await Promise.all([
    supabase.from('contatos').select('*').order('criado_em', { ascending: true }),
    supabase.from('registros').select('*').order('criado_em', { ascending: true }),
    supabase.from('mensagens').select('contato_id, conteudo').order('criada_em', { ascending: true }),
    supabase.from('agentes').select('*').maybeSingle(),
    supabase.from('conexoes').select('*').maybeSingle(),
    supabase.from('veiculos').select('*').order('criado_em', { ascending: false }),
  ]);

  const linhas = (registros.data ?? []) as LinhaRegistro[];
  const porColecao = (colecao: string) => linhas.filter(l => l.colecao === colecao).map(paraEntrada);

  const conversas: Record<string, string[]> = {};
  for (const m of mensagens.data ?? []) (conversas[m.contato_id] ??= []).push(m.conteudo);

  return {
    lojaId: loja.id,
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
    contacts: (contatos.data ?? []).map((c): Contact => ({
      id: c.id,
      name: c.nome,
      phone: c.telefone,
      vehicle: c.veiculo,
      value: Number(c.valor),
      source: c.origem,
      stage: c.etapa,
      owner: c.responsavel,
      notes: c.notas,
    })),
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
