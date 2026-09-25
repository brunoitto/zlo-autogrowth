'use client';

import { useId, useState, type KeyboardEvent } from 'react';
import { normalizar } from './catalogo';

const MAX = 60;

// Campo de texto com lista de sugestões. Só sugere: qualquer texto é aceito.
export function CampoSugestao({ opcoes, value, onChange, ...input }: {
  opcoes: string[]; value: string; onChange: (valor: string) => void;
  name: string; required?: boolean; maxLength?: number; placeholder?: string; autoFocus?: boolean;
}) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);

  // Quem começa com o texto vem antes de quem só contém.
  const busca = normalizar(value);
  const lista = !busca ? opcoes.slice(0, MAX) : [
    ...opcoes.filter(o => normalizar(o).startsWith(busca)),
    ...opcoes.filter(o => !normalizar(o).startsWith(busca) && normalizar(o).includes(busca)),
  ].filter(o => normalizar(o) !== busca).slice(0, MAX);
  const visivel = aberto && lista.length > 0;

  function escolher(opcao: string) {
    onChange(opcao);
    setAberto(false);
  }

  function teclar(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape' && visivel) { e.preventDefault(); e.stopPropagation(); setAberto(false); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!visivel) { setAberto(true); setAtivo(0); return; }
      setAtivo(a => (a + (e.key === 'ArrowDown' ? 1 : -1) + lista.length) % lista.length);
      return;
    }
    if ((e.key === 'Enter' || e.key === 'Tab') && visivel && lista[ativo]) {
      if (e.key === 'Enter') e.preventDefault();
      escolher(lista[ativo]);
    }
  }

  // Destaca o trecho digitado dentro da sugestão.
  function realce(opcao: string) {
    const i = normalizar(opcao).indexOf(busca);
    if (!busca || i < 0) return opcao;
    return <>{opcao.slice(0, i)}<mark>{opcao.slice(i, i + busca.length)}</mark>{opcao.slice(i + busca.length)}</>;
  }

  return <div className="ws-sugestao">
    <input {...input} value={value} autoComplete="off"
      role="combobox" aria-expanded={visivel} aria-controls={id} aria-autocomplete="list"
      aria-activedescendant={visivel ? `${id}-${ativo}` : undefined}
      onChange={e => { onChange(e.target.value); setAberto(true); setAtivo(0); }}
      onFocus={() => { setAberto(true); setAtivo(0); }}
      onBlur={() => setAberto(false)}
      onKeyDown={teclar}/>
    {visivel && <ul id={id} role="listbox">
      {lista.map((opcao, i) => <li key={opcao} id={`${id}-${i}`} role="option" aria-selected={i === ativo}
        ref={i === ativo ? el => el?.scrollIntoView({ block: 'nearest' }) : undefined}
        onMouseDown={e => { e.preventDefault(); escolher(opcao); }}
        onMouseEnter={() => setAtivo(i)}>{realce(opcao)}</li>)}
    </ul>}
  </div>;
}
