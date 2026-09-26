import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import ts from 'typescript';

function modulo(path, dependencias = {}) {
  const code = ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const contexto = { exports: {}, console, require: name => dependencias[name] ?? {} };
  vm.runInNewContext(code, contexto);
  return contexto.exports;
}
const assinatura = modulo('src/lib/assinatura-atendimento.ts');
assert.equal(assinatura.assinarMensagem('Bruno Ito', 'Olá!\nTudo bem?'), '*Bruno Ito:*\nOlá!\nTudo bem?');
assert.equal(assinatura.assinarMensagem(' *Bruno*\nIto ', ' Olá '), '*Bruno Ito:*\nOlá');
assert.throws(() => assinatura.assinarMensagem('***', 'Olá'));
assert.equal(assinatura.separarAssinatura('*Bruno Ito:*\nOlá').nome, 'Bruno Ito:');
assert.equal(assinatura.separarAssinatura('Mensagem antiga sem assinatura'), null);

let owner = 'Bruno Ito', autorizado = true, papel = 'admin';
const envios = [], gravacoes = [];
const db = { from(table) {
  let values, update = false;
  const filtros = {};
  const query = {
    select() { return query; }, eq(k, v) { filtros[k] = v; return query; }, is() { return query; },
    insert(v) { values = v; gravacoes.push({ table, ...v }); return query; },
    update() { update = true; return query; },
    limit() { return Promise.resolve(result()); },
    maybeSingle() { return Promise.resolve(result()); }, single() { return Promise.resolve(result()); },
    then(resolve, reject) { return Promise.resolve(result()).then(resolve, reject); },
  };
  function result() {
    if (values || update) return { data: { id: 'mensagem-1' }, error: null };
    const data = table === 'contatos' ? { telefone: '5511999999999', responsavel: owner }
      : table === 'conexoes' ? { status: 'conectado' }
      : table === 'registros' ? autorizado && filtros.titulo === 'Bruno Ito' && filtros.loja_id === 'loja-1' ? [{ id: 'pessoa-1' }] : []
      : table === 'atendimento_zlo_conversas' ? { telefone: '5511888888888', lead_id: 'lead-1' }
      : table === 'leads' ? { vendedor: owner }
      : table === 'atendimento_zlo_equipe' ? autorizado && filtros.nome === 'Bruno Ito' ? { id: 'pessoa-zlo-1' } : null
      : null;
    return { data, error: null };
  }
  return query;
} };
const evolution = { INSTANCIA_COMERCIAL_ZLO: 'comercial-zlo', lerStatus: async () => ({ ok: true, dados: { conectado: true } }), enviarTexto: async (...args) => { envios.push(args); return { ok: true, dados: { id: 'external-1' } }; } };
const workspace = modulo('src/lib/acoes/workspace.ts', {
  '@/lib/assinatura-atendimento': assinatura,
  '@/lib/evolution': evolution,
  '@/lib/supabase/server': { clienteServidor: async () => db },
  '@/lib/sessao': { exigirLoja: async () => ({ id: 'loja-1' }) },
  'next/cache': { revalidatePath() {} },
});
const admin = modulo('src/lib/acoes/atendimento-admin.ts', {
  '@/lib/assinatura-atendimento': assinatura,
  '@/lib/evolution': evolution,
  '@/lib/supabase/servico': { clienteServico: () => db },
  '@/lib/admin': { exigirAdmin: async () => ({ papel }), adminCompleto: p => p !== 'subadmin' },
});
let r = await workspace.responderWhatsapp('contato-1', 'Olá!');
assert.equal(r.ok, true);
assert.equal(r.conteudo, '*Bruno Ito:*\nOlá!');
assert.equal(gravacoes.at(-1).conteudo, envios.at(-1)[2]);
assert.equal(envios.at(-1)[0], 'loja-1');
await admin.responderAtendimentoAdmin('lead-1', 'Conheça o sistema');
assert.equal(envios.at(-1)[0], 'comercial-zlo');
assert.equal(envios.at(-1)[2], '*Bruno Ito:*\nConheça o sistema');
assert.equal(gravacoes.at(-1).conteudo, envios.at(-1)[2]);
const total = envios.length;
owner = '';
assert.equal((await workspace.responderWhatsapp('contato-1', 'Olá')).ok, false);
await assert.rejects(() => admin.responderAtendimentoAdmin('lead-1', 'Olá'));
owner = 'Nome fora da equipe';
assert.equal((await workspace.responderWhatsapp('contato-1', 'Olá')).ok, false);
await assert.rejects(() => admin.responderAtendimentoAdmin('lead-1', 'Olá'));
owner = 'Bruno Ito'; autorizado = false;
assert.equal((await workspace.responderWhatsapp('contato-1', 'Olá')).ok, false);
await assert.rejects(() => admin.responderAtendimentoAdmin('lead-1', 'Olá'));
assert.equal(envios.length, total, 'Sem responsável válido, nenhum envio externo é executado');
assert.equal((await workspace.atribuirResponsavelContato('contato-1', 'Bruno Ito')).ok, false, 'Não atribui pessoa fora da equipe da loja');
papel = 'subadmin';
await assert.rejects(() => admin.adicionarAtendenteAdmin('Bruno Ito'));
await assert.rejects(() => admin.removerAtendenteAdmin('pessoa-1'));
console.log('Assinatura: formato WhatsApp, histórico igual ao envio, isolamento de equipes, responsável ausente/removido e permissões OK.');
