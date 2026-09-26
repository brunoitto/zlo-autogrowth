'use client';

import type { SelectHTMLAttributes } from 'react';

export function ResponsavelSelect({ nomes, atual = '', ...props }: {
  nomes: string[];
  atual?: string;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'>) {
  const opcoes = [...new Set(nomes)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return <select {...props}>
    <option value="">Selecione o responsável</option>
    {atual && !opcoes.includes(atual) && <option value={atual}>{atual} (fora da equipe)</option>}
    {opcoes.map(nome => <option key={nome} value={nome}>{nome}</option>)}
  </select>;
}
