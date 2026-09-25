'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { clienteServidor } from '@/lib/supabase/server';
import { exigirLoja } from '@/lib/sessao';
import { CONVERSA_MAXIMA, paraEntrevista, limparRespostas, obrigatorias, type StatusEntrevista, type Turno } from '@/lib/conhecimento';
import { conduzirEntrevista, gerarEGravarBase } from '@/lib/conhecimento-ia';
import type { Resultado } from './workspace';

const falha = (erro: string) => ({ ok: false as const, erro });
const uuid = (valor: unknown) => typeof valor === 'string' && /^[0-9a-f-]{36}$/i.test(valor);

/** Loja edita só arquivo básico e só dono/gestor: quem barra de verdade é
 * salvar_conhecimento_loja no banco; aqui só troca o erro genérico por um claro. */
export async function salvarArquivoLoja(id: string, conteudo: string): Promise<Resultado> {
  const loja = await exigirLoja();
  if (loja.papel !== 'dono' && loja.papel !== 'gestor') return falha('Só o dono ou o gestor editam a base de conhecimento.');
  if (!uuid(id)) return falha('Arquivo inválido.');
  if (conteudo.length > 60000) return falha('Arquivo grande demais.');

  const supabase = await clienteServidor();
  const { error } = await supabase.rpc('salvar_conhecimento_loja', { p_id: id, p_conteudo: conteudo });
  if (error) {
    console.error('Falha ao salvar arquivo da base:', error.message);
    return falha(error.code === '42501' ? 'Este arquivo é editado pela equipe ZLO.' : 'Não foi possível salvar agora. Tente novamente.');
  }
  revalidatePath('/dashboard', 'layout');
  return { ok: true };
}

export async function salvarEntrevista(respostas: Record<string, string>, enviar: boolean): Promise<Resultado> {
  const loja = await exigirLoja();
  if (loja.papel !== 'dono' && loja.papel !== 'gestor') return falha('Só o dono ou o gestor respondem a entrevista.');

  const limpas = limparRespostas(respostas);
  if (enviar && obrigatorias.some(id => !limpas[id])) return falha('Preencha pelo menos nome da loja, telefones e horário antes de enviar.');

  const supabase = await clienteServidor();
  const { error } = await supabase.rpc('salvar_entrevista', { p_loja: loja.id, p_respostas: limpas, p_enviar: enviar });
  if (error) {
    console.error('Falha ao salvar entrevista:', error.message);
    return falha('Não foi possível salvar agora. Tente novamente.');
  }
  if (enviar) after(async () => {
    const g = await gerarEGravarBase(loja.id);
    if (!g.ok) console.error('Base de conhecimento: geração após o formulário falhou —', g.erro);
  });
  revalidatePath('/dashboard', 'layout');
  revalidatePath('/admin', 'layout');
  return { ok: true };
}

export type TurnoResultado =
  | { ok: true; resposta: Turno; respostas: Record<string, string>; status: StatusEntrevista }
  | { ok: false; erro: string };

/** Um turno da entrevista com a IA. `mensagem` vazia só vale para abrir a
 * conversa. Ao concluir, a base é gerada depois da resposta (via `after`):
 * o lojista não fica esperando a IA escrever todos os arquivos. */
export async function conversarEntrevista(mensagem: string): Promise<TurnoResultado> {
  const loja = await exigirLoja();
  if (loja.papel !== 'dono' && loja.papel !== 'gestor') return falha('Só o dono ou o gestor respondem a entrevista.');
  const texto = mensagem.trim();
  if (texto.length > 4000) return falha('Mensagem longa demais. Divida em partes.');

  const supabase = await clienteServidor();
  const { data } = await supabase.from('entrevistas').select('respostas, conversa, status, enviada_em, gerada_em').maybeSingle();
  const atual = paraEntrevista(data ?? null);
  if (!texto && atual.conversa.length) return falha('Escreva sua resposta.');
  if (atual.conversa.length >= CONVERSA_MAXIMA) return falha('A conversa chegou ao limite. Revise as respostas organizadas ou fale com a equipe ZLO.');

  const conversa: Turno[] = texto ? [...atual.conversa, { autor: 'loja', texto }] : [];
  const r = await conduzirEntrevista(loja.id, atual.respostas, conversa);
  if (!r.ok) return r;

  const resposta: Turno = { autor: 'ia', texto: r.texto.slice(0, 8000) };
  const { error } = await supabase.rpc('salvar_conversa_entrevista', {
    p_loja: loja.id, p_respostas: limparRespostas(r.respostas), p_conversa: [...conversa, resposta], p_concluir: r.concluir,
  });
  if (error) {
    console.error('Falha ao salvar a conversa da entrevista:', error.message);
    return falha('Não foi possível salvar agora. Tente novamente.');
  }

  if (r.concluir) {
    after(async () => {
      const g = await gerarEGravarBase(loja.id);
      if (!g.ok) console.error('Base de conhecimento: geração após a entrevista falhou —', g.erro);
    });
    revalidatePath('/admin', 'layout');
  }
  return { ok: true, resposta, respostas: limparRespostas(r.respostas), status: r.concluir ? 'enviada' : atual.status };
}
