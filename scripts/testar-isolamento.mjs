// Prova que o isolamento entre lojas funciona de verdade: cria duas contas,
// tenta invadir uma a partir da outra e apaga tudo no fim. Rode sempre que
// mexer no schema ou nas policies:
//
//   npm run testar:isolamento
//
// Exige `supabase link` feito e login no CLI. A chave service_role é lida do
// CLI em memória, só para criar e remover os usuários do teste.

import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const URL = 'https://gdwswgrdowdzwqlyltkq.supabase.co';
const PUB = 'sb_publishable_aWPyOkboYtwnkQ2guZI-BQ_PaA1g_MJ';
const SENHA = 'SenhaDeTeste!2026';
const marca = Date.now();

// A chave secreta é lida do CLI pelo próprio script: nunca passa por argumento
// de shell, variável exportada ou arquivo. Serve só para criar e apagar os
// usuários do teste.
const ADMIN = JSON.parse(execFileSync('supabase',
  ['projects', 'api-keys', '--project-ref', 'gdwswgrdowdzwqlyltkq', '-o', 'json'],
  { cwd: '/Users/brunoito/Documents/GrupoZLO_AutoGrowth', encoding: 'utf8' },
)).find(k => k.name === 'service_role').api_key;

const admin = createClient(URL, ADMIN, { auth: { autoRefreshToken: false, persistSession: false } });
let passou = 0, falhou = 0;
const ok  = m => { passou++; console.log('  PASSOU  ' + m); };
const bad = m => { falhou++; console.log('  FALHOU  ' + m); };
const criados = [];

async function sessao(rotulo) {
  const email = `zlo-rls-${rotulo}-${marca}@example.org`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
  if (error) throw new Error(`createUser: ${error.message}`);
  criados.push(data.user.id);
  const sb = createClient(URL, PUB, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error: e2 } = await sb.auth.signInWithPassword({ email, password: SENHA });
  if (e2) throw new Error(`signIn: ${e2.message}`);
  return { sb, id: data.user.id };
}

const deveBloquear = async (rotulo, promessa) => {
  const { data, error } = await promessa;
  if (error) ok(`${rotulo} — bloqueado (${error.code})`);
  else if (Array.isArray(data) && data.length === 0) ok(`${rotulo} — bloqueado (0 linhas)`);
  else bad(`${rotulo} — PASSOU: ${JSON.stringify(data)} VAZAMENTO`);
};

try {
  const a = await sessao('a');
  const b = await sessao('b');

  const { data: lojaA, error: ea } = await a.sb.rpc('criar_loja', { p_nome: 'Loja A', p_email: '', p_timezone: 'America/Sao_Paulo' });
  const { data: lojaB, error: eb } = await b.sb.rpc('criar_loja', { p_nome: 'Loja B', p_email: '', p_timezone: 'America/Sao_Paulo' });
  if (ea || eb) throw new Error(`criar_loja: ${ea?.message || eb?.message}`);
  ok('cada usuário criou a própria loja');

  await a.sb.from('contatos').insert({ loja_id: lojaA, nome: 'Cliente da A', telefone: '11999990000' });
  await b.sb.from('contatos').insert({ loja_id: lojaB, nome: 'Cliente da B', telefone: '11999991111' });
  await a.sb.from('registros').insert({ loja_id: lojaA, colecao: 'memoria', titulo: 'Segredo da A' });
  await b.sb.from('registros').insert({ loja_id: lojaB, colecao: 'memoria', titulo: 'Segredo da B' });

  console.log('\nLeitura normal:');
  const va = await a.sb.from('contatos').select('nome');
  const vb = await b.sb.from('contatos').select('nome');
  if (JSON.stringify(va.data?.map(r => r.nome)) === '["Cliente da A"]') ok('A vê só o contato da A'); else bad('A vê ' + JSON.stringify(va.data));
  if (JSON.stringify(vb.data?.map(r => r.nome)) === '["Cliente da B"]') ok('B vê só o contato da B'); else bad('B vê ' + JSON.stringify(vb.data));

  const la = await a.sb.from('lojas').select('nome');
  if (JSON.stringify(la.data?.map(r => r.nome)) === '["Loja A"]') ok('A vê só a própria loja'); else bad('A vê ' + JSON.stringify(la.data));

  const ra = await a.sb.from('registros').select('titulo');
  if (JSON.stringify(ra.data?.map(r => r.titulo)) === '["Segredo da A"]') ok('A vê só a própria memória'); else bad('A vê ' + JSON.stringify(ra.data));

  console.log('\nTentativas de invasão pela conta A:');
  await deveBloquear('ler contatos da B por loja_id', a.sb.from('contatos').select('nome').eq('loja_id', lojaB));
  await deveBloquear('gravar contato carimbado com a loja B', a.sb.from('contatos').insert({ loja_id: lojaB, nome: 'Injetado' }));
  await deveBloquear('editar contatos da B', a.sb.from('contatos').update({ nome: 'Sequestrado' }).eq('loja_id', lojaB).select());
  await deveBloquear('apagar contatos da B', a.sb.from('contatos').delete().eq('loja_id', lojaB).select());
  await deveBloquear('se inserir como membro da loja B', a.sb.from('membros').insert({ loja_id: lojaB, user_id: a.id, papel: 'dono' }));
  await deveBloquear('renomear a loja B', a.sb.from('lojas').update({ nome: 'Tomada' }).eq('id', lojaB).select());
  await deveBloquear('ler a equipe da loja B', a.sb.from('membros').select('user_id').eq('loja_id', lojaB));
  await deveBloquear('ler os leads da landing page', a.sb.from('leads').select('nome'));
  await deveBloquear('criar uma segunda loja para si', a.sb.rpc('criar_loja', { p_nome: 'Pirata', p_email: '', p_timezone: 'America/Sao_Paulo' }));
  await deveBloquear('ler o agente da loja B', a.sb.from('agentes').select('instrucoes').eq('loja_id', lojaB));
  await deveBloquear('ler a conexão Evolution da loja B', a.sb.from('conexoes').select('evolution_url').eq('loja_id', lojaB));

  console.log('\nVisitante anônimo (landing page):');
  const anon = createClient(URL, PUB, { auth: { persistSession: false } });
  await deveBloquear('ler contatos deslogado', anon.from('contatos').select('nome'));
  await deveBloquear('ler lojas deslogado', anon.from('lojas').select('nome'));
  await deveBloquear('ler leads deslogado', anon.from('leads').select('nome'));
  const envio = await anon.from('leads').insert({ nome: 'Novo', empresa: 'Loja X', telefone: '11988887777', estoque: '30' });
  if (envio.error) bad('formulário público não envia lead: ' + envio.error.message); else ok('formulário público consegue enviar lead');
} catch (e) {
  bad('erro no teste: ' + e.message);
} finally {
  // Apagar o usuário só derruba a linha em `membros`; a loja fica órfã.
  // Por isso as lojas são removidas explicitamente, antes dos usuários.
  const { data: vinculos } = await admin.from('membros').select('loja_id').in('user_id', criados);
  const lojas = [...new Set((vinculos ?? []).map(v => v.loja_id))];
  if (lojas.length) await admin.from('lojas').delete().in('id', lojas);
  for (const id of criados) await admin.auth.admin.deleteUser(id);
  await admin.from('leads').delete().eq('empresa', 'Loja X').eq('telefone', '11988887777');
  console.log(`\nlimpeza: ${criados.length} usuários, ${lojas.length} lojas e os leads de teste removidos`);
}

console.log(`\n${passou} passaram, ${falhou} falharam`);
