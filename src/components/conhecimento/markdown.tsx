import type { ReactNode } from 'react';

/** Markdown enxuto para os arquivos da base: títulos, listas, checklists,
 * tabelas, **negrito**, `código` e links http(s). Monta elementos React —
 * nada vira HTML cru, então conteúdo do arquivo não injeta script. */
export function Markdown({ texto }: { texto: string }) {
  const linhas = texto.replace(/\r\n/g, '\n').split('\n');
  const blocos: ReactNode[] = [];
  let i = 0;

  while (i < linhas.length) {
    const linha = linhas[i];
    const k = blocos.length;

    if (!linha.trim()) { i++; continue; }

    const titulo = /^(#{1,3})\s+(.*)$/.exec(linha);
    if (titulo) {
      const Tag = (['h2', 'h3', 'h4'] as const)[titulo[1].length - 1];
      blocos.push(<Tag key={k}>{inline(titulo[2])}</Tag>);
      i++;
      continue;
    }

    if (/^\s*[-*]\s+/.test(linha)) {
      const itens: ReactNode[] = [];
      while (i < linhas.length && /^\s*[-*]\s+/.test(linhas[i])) {
        const item = linhas[i].replace(/^\s*[-*]\s+/, '');
        const check = /^\[( |x)\]\s*(.*)$/i.exec(item);
        itens.push(<li key={i} className={check ? 'kb-check' : undefined}>{check ? <><input type="checkbox" checked={check[1] !== ' '} readOnly tabIndex={-1}/> {inline(check[2])}</> : inline(item)}</li>);
        i++;
      }
      blocos.push(<ul key={k}>{itens}</ul>);
      continue;
    }

    if (linha.trim().startsWith('|')) {
      const linhasTabela: string[][] = [];
      while (i < linhas.length && linhas[i].trim().startsWith('|')) {
        const celulas = linhas[i].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        if (!celulas.every(c => /^:?-{2,}:?$/.test(c))) linhasTabela.push(celulas);
        i++;
      }
      const [cabecalho, ...corpo] = linhasTabela;
      if (!cabecalho) continue;
      blocos.push(<div key={k} className="ws-table-wrap"><table className="ws-table">
        <thead><tr>{cabecalho.map((c, j) => <th key={j}>{inline(c)}</th>)}</tr></thead>
        <tbody>{corpo.map((l, r) => <tr key={r}>{l.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>)}</tbody>
      </table></div>);
      continue;
    }

    const paragrafo: string[] = [];
    while (i < linhas.length && linhas[i].trim() && !/^(#{1,3}\s|\s*[-*]\s+|\s*\|)/.test(linhas[i])) paragrafo.push(linhas[i++]);
    blocos.push(<p key={k}>{paragrafo.flatMap((l, j) => (j ? [<br key={`br${j}`}/>, ...inline(l)] : inline(l)))}</p>);
  }

  return <div className="kb-md">{blocos}</div>;
}

function inline(texto: string): ReactNode[] {
  const partes: ReactNode[] = [];
  const padrao = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s)]+)/g;
  let ultimo = 0;
  for (const m of texto.matchAll(padrao)) {
    if (m.index > ultimo) partes.push(texto.slice(ultimo, m.index));
    const k = partes.length;
    if (m[1]) partes.push(<strong key={k}>{m[1]}</strong>);
    else if (m[2]) partes.push(<code key={k}>{m[2]}</code>);
    else partes.push(<a key={k} href={m[4] ?? m[5]} target="_blank" rel="noopener noreferrer">{m[3] ?? m[5]}</a>);
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}
