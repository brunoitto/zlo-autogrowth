// Gera src/components/workspace/versoes.json com as versões de cada modelo do
// catálogo, a partir da tabela FIPE. Na FIPE o nome já vem junto
// ("Corolla XEi 2.0 Flex 16V Aut."): o script separa pelo modelo mais longo
// do catálogo que for prefixo ("Corolla Cross XRE…" fica em Corolla Cross).
// Rode quando mexer no catálogo ou para atualizar as versões:
//
//   npm run gerar:versoes

import { writeFileSync } from 'node:fs';
import { catalogo, normalizar } from '../src/components/workspace/catalogo.ts';

const API = 'https://parallelum.com.br/fipe/api/v1/carros/marcas';
const DESTINO = new URL('../src/components/workspace/versoes.json', import.meta.url);

// Nomes que na FIPE são diferentes dos do catálogo.
const NA_FIPE = {
  'Chevrolet': ['GM - Chevrolet'],
  'Volkswagen': ['VW - VolksWagen'],
  'Kia': ['Kia Motors'],
  'Caoa Chery': ['Caoa Chery', 'Caoa Chery/Chery'],
  'Caoa Changan': ['Caoa Changan', 'CHANGAN'],
};

// Hífen e ponto viram espaço: "C-180" casa com "C 180".
const chave = s => normalizar(s).replace(/[-.]/g, ' ').replace(/\s+/g, ' ');

async function buscar(url) {
  for (let tentativa = 1; ; tentativa++) {
    const r = await fetch(url);
    if (r.ok) return r.json();
    if (tentativa === 5) throw new Error(`${r.status} em ${url}`);
    await new Promise(ok => setTimeout(ok, 2000 * tentativa));
  }
}

const fipe = await buscar(API);
const versoes = {};
let total = 0;

for (const [marca, modelos] of Object.entries(catalogo)) {
  const nomes = (NA_FIPE[marca] ?? [marca]).map(chave);
  const codigos = fipe.filter(m => nomes.includes(chave(m.nome))).map(m => m.codigo);
  if (!codigos.length) { console.warn(`! ${marca}: não está na FIPE`); continue; }

  // Mais longo primeiro, para "Corolla Cross" ganhar de "Corolla".
  const porTamanho = [...modelos].sort((a, b) => b.length - a.length);
  const daMarca = {};
  for (const codigo of codigos) {
    const { modelos: daFipe } = await buscar(`${API}/${codigo}/modelos`);
    for (const { nome } of daFipe) {
      const limpo = nome.replace(/\s+/g, ' ').trim();
      const k = chave(limpo);
      const modelo = porTamanho.find(m => k === chave(m) || k.startsWith(chave(m) + ' '));
      if (!modelo) continue;
      // Avança palavra a palavra até cobrir o modelo, porque a grafia da FIPE
      // pode variar ("C-180" x "C 180").
      const palavras = limpo.split(' ');
      let i = 0;
      while (i < palavras.length && chave(palavras.slice(0, i + 1).join(' ')).length <= chave(modelo).length) i++;
      const versao = palavras.slice(i).join(' ');
      if (versao) (daMarca[modelo] ??= new Set()).add(versao);
    }
  }
  versoes[marca] = Object.fromEntries(Object.entries(daMarca)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([m, v]) => [m, [...v].sort((a, b) => a.localeCompare(b, 'pt-BR'))]));
  const n = Object.values(daMarca).reduce((s, v) => s + v.size, 0);
  total += n;
  console.log(`${marca}: ${n} versões`);
}

writeFileSync(DESTINO, JSON.stringify(versoes) + '\n');
console.log(`\n${total} versões gravadas.`);
