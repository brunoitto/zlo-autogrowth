'use client';

import { clienteNavegador } from '@/lib/supabase/client';

const LADO_MAXIMO = 1600;
const QUALIDADE = 0.82;
const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
export const TAMANHO_MAXIMO = 5 * 1024 * 1024;

/** Foto de celular chega com 4–8 MB e 4000px. Reduzir no navegador antes do
 * envio deixa o upload rápido no 4G do pátio e economiza Storage. O Storage
 * recusa acima de 5 MB de qualquer forma; aqui só evitamos a viagem perdida. */
async function reduzir(arquivo: File): Promise<Blob> {
  const imagem = await createImageBitmap(arquivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(imagem.width * escala);
  canvas.height = Math.round(imagem.height * escala);
  const ctx = canvas.getContext('2d')!;
  // JPEG não tem transparência: sem fundo, um PNG recortado viraria preto.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);
  imagem.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('Não foi possível processar a imagem.')), 'image/jpeg', QUALIDADE));
}

/** Envia direto do navegador para o Storage, sem passar pelo servidor do
 * Next. Quem autoriza é a policy do bucket: o primeiro segmento do caminho tem
 * de ser a loja do usuário logado. Devolve o caminho para gravar em `fotos`. */
export async function enviarFoto(lojaId: string, veiculoId: string, arquivo: File): Promise<string> {
  if (!TIPOS.includes(arquivo.type)) throw new Error('Use fotos em JPEG, PNG ou WebP.');
  const blob = await reduzir(arquivo);
  if (blob.size > TAMANHO_MAXIMO) throw new Error('A foto passou de 5 MB mesmo depois de reduzida.');

  const caminho = `${lojaId}/${veiculoId}/${crypto.randomUUID()}.jpg`;
  const { error } = await clienteNavegador().storage.from('veiculos').upload(caminho, blob, {
    contentType: 'image/jpeg',
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw new Error('Não foi possível enviar a foto. Tente novamente.');
  return caminho;
}

/** Limpeza de fotos enviadas num cadastro que foi cancelado. Melhor esforço:
 * se falhar, sobra um arquivo no bucket, e a exclusão do veículo varre a
 * pasta inteira depois. */
export async function descartarFotos(caminhos: string[]) {
  if (!caminhos.length) return;
  await clienteNavegador().storage.from('veiculos').remove(caminhos).catch(() => undefined);
}
