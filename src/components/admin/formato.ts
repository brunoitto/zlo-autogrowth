/** O custo por chamada fica na casa dos centavos de dólar; abaixo de US$ 1 as
 * casas extras evitam que tudo apareça como US$ 0,00. */
export const usd = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: valor > 0 && valor < 1 ? 4 : 2 });

export const tokens = (valor: number) =>
  valor >= 1_000_000 ? `${(valor / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
    : valor >= 1_000 ? `${(valor / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
      : valor.toLocaleString('pt-BR');

export const data = (valor: string | null) =>
  valor ? new Date(valor).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' }) : '—';

export const dataHora = (valor: string | null) =>
  valor ? new Date(valor).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : 'Nunca';

export const telefone = (numero: string) => {
  const d = numero.replace(/\D/g, '');
  if (d.length < 12) return numero || '—';
  return `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, -4)}-${d.slice(-4)}`;
};

export const CORES = { assistente: '#e2593a', agente: '#4f8fe6' } as const;
export const ROTULOS = { assistente: 'Assistente ZLO', agente: 'Agente de atendimento' } as const;
