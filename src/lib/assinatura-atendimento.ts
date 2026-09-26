/** O asterisco simples é o formato de negrito do WhatsApp. A assinatura é
 * montada também no servidor, a partir do responsável salvo no contato. */
export function nomeAssinatura(nome: string) {
  return nome.replace(/[*_~`\r\n]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function assinarMensagem(nome: string, mensagem: string) {
  const assinatura = nomeAssinatura(nome);
  if (!assinatura) throw new Error('Selecione um responsável antes de enviar.');
  return `*${assinatura}:*\n${mensagem.trim()}`;
}
export function separarAssinatura(texto: string) {
  const assinatura = /^\*([^*\n]+:)\*\n([\s\S]*)$/.exec(texto);
  return assinatura ? { nome: assinatura[1], mensagem: assinatura[2] } : null;
}
