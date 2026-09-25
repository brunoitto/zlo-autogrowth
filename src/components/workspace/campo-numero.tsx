'use client';

import type { ChangeEvent } from 'react';

function formatarNumero(valor: string, decimal = false) {
  const [inteiro, ...fracao] = valor.replace(/[^\d,]/g, '').split(',');
  const agrupado = inteiro.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decimal && fracao.length ? `${agrupado || '0'},${fracao.join('').slice(0, 2)}` : agrupado;
}

export const lerNumero = (valor: string) => Number(valor.replace(/\./g, '').replace(',', '.'));

export function CampoNumero({ name, inicial, decimal = false, maximo, required = true }: { name: string; inicial: number | ''; decimal?: boolean; maximo?: number; required?: boolean }) {
  function formatar(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const antes = input.value;
    const cursor = input.selectionStart ?? antes.length;
    const caracteres = antes.slice(0, cursor).replace(/\./g, '').length;
    const formatado = formatarNumero(antes, decimal);
    input.value = formatado;
    let posicao = 0;
    let contagem = 0;
    while (posicao < formatado.length && contagem < caracteres) {
      if (formatado[posicao] !== '.') contagem++;
      posicao++;
    }
    input.setSelectionRange(posicao, posicao);
    input.setCustomValidity(maximo !== undefined && lerNumero(formatado) > maximo ? `Informe um valor de até ${maximo.toLocaleString('pt-BR')}.` : '');
  }

  return <input name={name} type="text" inputMode={decimal ? 'decimal' : 'numeric'} required={required}
    pattern={decimal ? '[0-9.]+(,[0-9]{1,2})?' : '[0-9.]+'}
    title={decimal ? 'Ex.: 100.000 ou 100.000,50' : 'Ex.: 20.000'}
    defaultValue={inicial === '' ? '' : inicial.toLocaleString('pt-BR', { maximumFractionDigits: decimal ? 2 : 0 })}
    onChange={formatar}/>;
}

