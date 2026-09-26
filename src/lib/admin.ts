import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { clienteServidor } from './supabase/server';
import type { Database } from './supabase/types';
import { ehEtapa, type LeadCrm } from './crm';
import { paraArquivo, paraEntrevista } from './conhecimento';
import { limitesDoMes, type Lancamento } from './financeiro';

export type LojaAdmin = Database['public']['Functions']['admin_lojas']['Returns'][number];
export type UsoDiario = Database['public']['Functions']['admin_uso_diario']['Returns'][number];
export type ModeloIA = Database['public']['Tables']['modelos_ia']['Row'];
export type SolicitacaoAdmin = Database['public']['Functions']['admin_solicitacoes']['Returns'][number];

export type Membro = { email: string; papel: string; criado_em: string; ultimo_acesso: string | null };
export type AgenteAdmin = {
  nome: string; loja_nome: string; tom: string; instrucoes: string; saudacao: string;
  transferencia: string; horarios: string; ativo: boolean; liberado: boolean;
  provider: string; model: string; temperature: number; limite_mensal_usd: number | null; atualizado_em: string;
};
export type DetalheLoja = {
  loja: { id: string; nome: string; email: string | null; timezone: string; criada_em: string; ativa: boolean; observacoes_admin: string; modelo_assistente: string };
  agente: AgenteAdmin | null;
  conexao: { status: string | null; numero: string | null; instancia: string | null; conectado_em: string | null };
  membros: Membro[];
  totais: { contatos: number; vendas: number; mensagens: number; memorias: number };
};

/** Porta de entrada do painel administrativo.
 * Quem não é admin recebe 404, não 403: a rota não se anuncia. A checagem
 * real está em cada função admin_* no banco — isto aqui só decide a tela.
 * `cache` evita repetir a ida ao Supabase quando layout e página chamam na
 * mesma requisição. */
export const exigirAdmin = cache(async () => {
  const supabase = await clienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?proximo=/admin');

  const papel = await papelDoUsuario(supabase);
  if (!papel) notFound();
  return { user, supabase, papel };
});

export type PapelAdmin = 'big_boss' | 'admin' | 'subadmin';

/** big_boss e admin têm acesso completo; subadmin só opera o painel. */
export const adminCompleto = (papel: PapelAdmin) => papel !== 'subadmin';

/** Enquanto a migration dos papéis não chega ao banco, `papel_admin` não
 * existe: cai para `eh_admin`, e quem já era admin continua admin completo. */
async function papelDoUsuario(supabase: Awaited<ReturnType<typeof clienteServidor>>): Promise<PapelAdmin | null> {
  const { data, error } = await supabase.rpc('papel_admin');
  if (!error) return data === 'big_boss' || data === 'admin' || data === 'subadmin' ? data : null;
  const { data: admin } = await supabase.rpc('eh_admin');
  return admin ? 'admin' : null;
}

export const PERIODOS = { '7': 'Últimos 7 dias', '30': 'Últimos 30 dias', '90': 'Últimos 90 dias', mes: 'Mês atual' } as const;
export type Periodo = keyof typeof PERIODOS;

export const paraPeriodo = (valor: string | string[] | undefined): Periodo =>
  typeof valor === 'string' && valor in PERIODOS ? valor as Periodo : 'mes';

/** Início do período em São Paulo. "Mês atual" é o que bate com a fatura do
 * provedor de IA; as janelas móveis servem para enxergar tendência. */
export function inicioDoPeriodo(periodo: Periodo) {
  const agora = new Date();
  if (periodo === 'mes') {
    const [ano, mes] = agora.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).split('-');
    return new Date(`${ano}-${mes}-01T00:00:00-03:00`);
  }
  return new Date(agora.getTime() - Number(periodo) * 86_400_000);
}

function falhou(error: { message: string } | null, oque: string) {
  if (error) console.error(`Falha ao carregar ${oque}:`, error.message);
}

export async function carregarPainel(periodo: Periodo) {
  const { supabase } = await exigirAdmin();
  const desde = inicioDoPeriodo(periodo).toISOString();

  const [lojas, uso] = await Promise.all([
    supabase.rpc('admin_lojas', { p_desde: desde }),
    supabase.rpc('admin_uso_diario', { p_desde: desde }),
  ]);
  falhou(lojas.error, 'lojas');
  falhou(uso.error, 'uso diário');

  return {
    desde,
    lojas: (lojas.data ?? []).map(l => ({
      ...l,
      custo_agente: Number(l.custo_agente),
      custo_assistente: Number(l.custo_assistente),
      tokens_agente: Number(l.tokens_agente),
      tokens_assistente: Number(l.tokens_assistente),
      contatos: Number(l.contatos),
      membros: Number(l.membros),
      limite_mensal_usd: l.limite_mensal_usd === null ? null : Number(l.limite_mensal_usd),
    })),
    uso: (uso.data ?? []).map(u => ({ ...u, custo: Number(u.custo), tokens: Number(u.tokens) })),
  };
}

export async function carregarLoja(id: string, periodo: Periodo) {
  const { supabase, papel } = await exigirAdmin();
  // Um id malformado faria o Postgres responder com erro de cast; tratar
  // como inexistente dá o mesmo 404 de uma loja apagada.
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const desde = inicioDoPeriodo(periodo).toISOString();

  const [detalhe, uso, modelos] = await Promise.all([
    supabase.rpc('admin_loja', { p_loja: id }),
    supabase.rpc('admin_uso_diario', { p_desde: desde, p_loja: id }),
    supabase.rpc('admin_modelos'),
  ]);
  falhou(detalhe.error, 'a loja');
  if (!detalhe.data) return null;

  const d = detalhe.data as unknown as DetalheLoja;
  if (d.agente) {
    d.agente.limite_mensal_usd = d.agente.limite_mensal_usd === null ? null : Number(d.agente.limite_mensal_usd);
    d.agente.temperature = Number(d.agente.temperature);
  }

  return {
    ...d,
    papel,
    uso: (uso.data ?? []).map(u => ({ ...u, custo: Number(u.custo), tokens: Number(u.tokens) })),
    modelos: (modelos.data ?? []).map(m => ({ ...m, preco_entrada: Number(m.preco_entrada), preco_saida: Number(m.preco_saida) })),
  };
}

/** Gasto da entrevista de onboarding e da geração da base, por loja. */
export async function carregarUsoConhecimento(periodo: Periodo) {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.rpc('admin_uso_conhecimento', { p_desde: inicioDoPeriodo(periodo).toISOString() });
  falhou(error, 'o gasto da entrevista');
  return (data ?? []).map(l => ({
    ...l,
    chamadas_entrevista: Number(l.chamadas_entrevista), entrada_entrevista: Number(l.entrada_entrevista),
    saida_entrevista: Number(l.saida_entrevista), custo_entrevista: Number(l.custo_entrevista),
    chamadas_geracao: Number(l.chamadas_geracao), entrada_geracao: Number(l.entrada_geracao),
    saida_geracao: Number(l.saida_geracao), custo_geracao: Number(l.custo_geracao),
  }));
}

export async function carregarModelos() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.rpc('admin_modelos');
  falhou(error, 'modelos');
  return (data ?? []).map(m => ({ ...m, preco_entrada: Number(m.preco_entrada), preco_saida: Number(m.preco_saida) }));
}

/** Financeiro é só do big_boss: os outros papéis recebem 404, como quem não é admin. */
export async function exigirBigBoss() {
  const sessao = await exigirAdmin();
  if (sessao.papel !== 'big_boss') notFound();
  return sessao;
}

export async function carregarFinanceiro(mes: string) {
  const { supabase } = await exigirBigBoss();
  const { de, ate } = limitesDoMes(mes);
  const [lancamentos, lojas] = await Promise.all([
    supabase.rpc('admin_fin_lancamentos', { p_de: de, p_ate: ate }),
    supabase.rpc('admin_fin_lojas'),
  ]);
  falhou(lancamentos.error, 'o financeiro');
  falhou(lojas.error, 'as lojas do financeiro');
  return {
    lancamentos: (lancamentos.data ?? []).map((l): Lancamento => ({ ...l, natureza: l.natureza === 'saida' ? 'saida' : 'entrada', valor: Number(l.valor) })),
    lojas: lojas.data ?? [],
  };
}

export async function carregarCrm(): Promise<LeadCrm[]> {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.rpc('admin_crm_leads');
  falhou(error, 'o CRM');
  return (data ?? []).map(l => ({
    ...l,
    etapa: ehEtapa(l.etapa) ? l.etapa : 'novo',
    origem: l.origem === 'manual' ? 'manual' : 'formulario',
    valor: l.valor === null ? null : Number(l.valor),
    notas: Number(l.notas),
  }));
}

export async function carregarSolicitacoes(): Promise<SolicitacaoAdmin[]> {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.rpc('admin_solicitacoes');
  falhou(error, 'as solicitações');
  return data ?? [];
}

/** Base de conhecimento e entrevista de uma loja, com todos os níveis. */
export async function carregarConhecimento(id: string) {
  const { supabase } = await exigirAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;

  const [detalhe, arquivos, entrevista] = await Promise.all([
    supabase.rpc('admin_loja', { p_loja: id }),
    supabase.rpc('admin_conhecimento', { p_loja: id }),
    supabase.rpc('admin_entrevista', { p_loja: id }),
  ]);
  falhou(detalhe.error, 'a loja');
  falhou(arquivos.error, 'a base de conhecimento');
  falhou(entrevista.error, 'a entrevista');
  if (!detalhe.data) return null;

  const { loja } = detalhe.data as unknown as DetalheLoja;
  const e = entrevista.data?.[0];
  return {
    loja: { id: loja.id, nome: loja.nome },
    arquivos: (arquivos.data ?? []).map(paraArquivo),
    entrevista: paraEntrevista(e ?? null),
  };
}
