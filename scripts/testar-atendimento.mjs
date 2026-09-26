import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { timingSafeEqual } from 'node:crypto';
import ts from 'typescript';

const source = ts.transpileModule(readFileSync('src/app/api/evolution/webhook/[segredo]/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const calls = [];
let failure = false;
class NextResponse {
  constructor(body, options = {}) { this.body = body; this.status = options.status ?? 200; }
  static json(body, options) { return new NextResponse(body, options); }
}
const db = { rpc: async (name, args) => { calls.push({ name, args }); return { data: [], error: failure ? { message: 'Teste' } : null }; } };
const context = { exports: {}, Buffer, process: { env: { EVOLUTION_WEBHOOK_SECRET: 'segredo-teste' } }, console: { error() {} }, require(name) {
  if (name === 'next/server') return { NextResponse, after() {} };
  if (name === 'node:crypto') return { timingSafeEqual };
  if (name.endsWith('/supabase/servico')) return { clienteServico: () => db };
  if (name.endsWith('/evolution')) return { INSTANCIA_COMERCIAL_ZLO: 'comercial-zlo', nomeDaInstancia: id => `zlo-${id.replaceAll('-', '')}`, ehConversaIndividual: jid => jid.endsWith('@s.whatsapp.net'), numeroDoJid: jid => jid.split('@')[0] };
  return {};
} };
vm.runInNewContext(source, context);
const event = (instance = 'zlo-comercialzlo', jid = '5511999999999@s.whatsapp.net') => ({ event: 'Message', instanceName: instance, data: { Info: { Chat: jid, ID: 'msg-1', PushName: 'Lead comercial' }, Message: { conversation: 'Quero conhecer o sistema' } } });
async function post(payload, segredo = 'segredo-teste') { calls.length = 0; return context.exports.POST({ json: async () => payload }, { params: Promise.resolve({ segredo }) }); }
assert.equal((await post(event(), 'incorreto')).status, 404);
assert.equal(calls.length, 0, 'Segredo inválido não deve consultar o banco');
await post(event());
assert.equal(calls.length, 1);
assert.equal(calls[0].name, 'registrar_mensagem_comercial_zlo', 'Mensagem comercial não pode chegar às tabelas dos lojistas');
assert.equal(calls[0].args.p_telefone, '5511999999999');
await post(event('zlo-lojista'));
assert.deepEqual(calls.map(c => c.name), ['numero_do_assistente', 'registrar_mensagem_whatsapp'], 'Conversa do lojista mantém o caminho existente');
await post(event('zlo-comercialzlo', 'grupo@g.us'));
assert.equal(calls.length, 0, 'Grupo não cria lead comercial');
const echo = event(); echo.data.Info.IsFromMe = true;
await post(echo); assert.equal(calls[0].args.p_from_me, true, 'Eco deve ser identificado para deduplicação transacional');
const lid = event('zlo-comercialzlo', 'anonimo@lid'); lid.data.Info.SenderAlt = '5511888888888@s.whatsapp.net';
await post(lid); assert.equal(calls[0].args.p_telefone, '5511888888888');
failure = true; assert.equal((await post(event())).status, 500, 'Falha de gravação precisa permitir reenvio do webhook');
console.log('Atendimento: segredo, separação ZLO/lojistas, grupos, eco, JID alternativo e erro de gravação OK.');
