import Link from 'next/link';
import { ClipboardList, FileText, Store, Wallet } from 'lucide-react';
import { SeletorPeriodo } from '@/components/admin/periodo';
import { data, tokens, usd } from '@/components/admin/formato';
import { carregarUsoConhecimento, paraPeriodo, PERIODOS } from '@/lib/admin';

const STATUS: Record<string, { rotulo: string; classe: string }> = {
  pendente: { rotulo: 'Em andamento', classe: '' },
  enviada: { rotulo: 'Gerando base', classe: 'blue' },
  gerada: { rotulo: 'Base gerada', classe: 'green' },
};

export default async function GastoEntrevistaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const periodo = paraPeriodo((await searchParams).periodo);
  const lojas = await carregarUsoConhecimento(periodo);

  const soma = (f: (l: typeof lojas[number]) => number) => lojas.reduce((n, l) => n + f(l), 0);
  const custoEntrevista = soma(l => l.custo_entrevista);
  const custoGeracao = soma(l => l.custo_geracao);
  const total = custoEntrevista + custoGeracao;
  const comGasto = lojas.filter(l => l.custo_entrevista + l.custo_geracao > 0);
  const concluidas = comGasto.filter(l => l.status_entrevista === 'gerada');

  const stats = [
    { rotulo: 'Gasto total', valor: usd(total), nota: `${tokens(soma(l => l.entrada_entrevista + l.saida_entrevista + l.entrada_geracao + l.saida_geracao))} tokens · ${PERIODOS[periodo].toLowerCase()}`, icon: Wallet },
    { rotulo: 'Entrevista com a IA', valor: usd(custoEntrevista), nota: `${soma(l => l.chamadas_entrevista)} chamadas · ${tokens(soma(l => l.entrada_entrevista))} entrada / ${tokens(soma(l => l.saida_entrevista))} saída`, icon: ClipboardList },
    { rotulo: 'Geração da base', valor: usd(custoGeracao), nota: `${soma(l => l.chamadas_geracao)} gerações · ${tokens(soma(l => l.entrada_geracao))} entrada / ${tokens(soma(l => l.saida_geracao))} saída`, icon: FileText },
    { rotulo: 'Custo médio por loja', valor: usd(concluidas.length ? concluidas.reduce((n, l) => n + l.custo_entrevista + l.custo_geracao, 0) / concluidas.length : 0), nota: `${concluidas.length} ${concluidas.length === 1 ? 'loja com base gerada' : 'lojas com base gerada'}`, icon: Store },
  ];

  return <>
    <div className="ws-page-heading"><div><p className="ws-overline">Administração</p><h1>Gasto da entrevista</h1><p>Consumo de IA só da entrevista de onboarding e da geração da base de conhecimento.</p></div><SeletorPeriodo atual={periodo} base="/admin/entrevista"/></div>

    <section className="ws-stats">{stats.map(({ rotulo, valor, nota, icon: Icon }) => <article className="ws-stat" key={rotulo}><div><span>{rotulo}</span><Icon size={17}/></div><strong>{valor}</strong><p>{nota}</p></article>)}</section>

    <section className="ws-card adm-secao">
      <div className="ws-card-header"><div><h2>Por loja</h2><p>Custo em dólar pelo preço do modelo no momento da chamada. Cada mensagem do lojista faz de 1 a 4 chamadas à IA. Consumo registrado antes desta tela não entra.</p></div></div>
      {lojas.length ? <div className="ws-table-wrap"><table className="ws-table">
        <thead><tr><th>Loja</th><th>Entrevista</th><th>Chamadas</th><th>Tokens (entrada / saída)</th><th>Entrevista</th><th>Gerações</th><th>Geração da base</th><th>Total</th></tr></thead>
        <tbody>{lojas.map(l => {
          const status = STATUS[l.status_entrevista ?? ''] ?? { rotulo: 'Não começou', classe: '' };
          return <tr key={l.loja_id}>
            <td><Link className="ws-person" href={`/admin/lojas/${l.loja_id}/conhecimento`}><span className="ws-avatar">{l.loja_nome.slice(0, 2).toUpperCase()}</span><span>{l.loja_nome}<small>{l.gerada_em ? `Base gerada em ${data(l.gerada_em)}` : 'Base ainda não gerada'}</small></span></Link></td>
            <td><span className={`ws-tag ${status.classe}`}>{status.rotulo}</span></td>
            <td>{l.chamadas_entrevista}</td>
            <td>{tokens(l.entrada_entrevista + l.entrada_geracao)} / {tokens(l.saida_entrevista + l.saida_geracao)}</td>
            <td className="ws-money">{usd(l.custo_entrevista)}</td>
            <td>{l.chamadas_geracao}</td>
            <td className="ws-money">{usd(l.custo_geracao)}</td>
            <td className="ws-money"><strong>{usd(l.custo_entrevista + l.custo_geracao)}</strong></td>
          </tr>;
        })}</tbody>
      </table></div> : <p className="ws-hint adm-vazio">Nenhuma entrevista ou geração no período.</p>}
    </section>
  </>;
}
