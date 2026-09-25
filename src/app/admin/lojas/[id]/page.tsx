import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft, FolderTree } from 'lucide-react';
import { FormAgente, FormLoja } from '@/components/admin/formularios';
import { GraficoUso } from '@/components/admin/grafico-uso';
import { SeletorPeriodo } from '@/components/admin/periodo';
import { data, dataHora, telefone, tokens, usd, ROTULOS } from '@/components/admin/formato';
import { adminCompleto, carregarLoja, inicioDoPeriodo, paraPeriodo, PERIODOS } from '@/lib/admin';

const papeis: Record<string, string> = { dono: 'Dono', gestor: 'Gestor', atendente: 'Atendente' };

export default async function LojaAdminPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const periodo = paraPeriodo((await searchParams).periodo);
  const detalhe = await carregarLoja(id, periodo);
  if (!detalhe) notFound();

  const { loja, agente, conexao, membros, totais, uso, modelos, papel } = detalhe;
  const desde = inicioDoPeriodo(periodo).toISOString();
  const porOrigem = (o: string) => uso.filter(u => u.origem === o);
  const custo = (o: string) => porOrigem(o).reduce((n, u) => n + u.custo, 0);
  const tk = (o: string) => porOrigem(o).reduce((n, u) => n + u.tokens, 0);

  const ficha = [
    ['E-mail da loja', loja.email || '—'],
    ['Cliente desde', data(loja.criada_em)],
    ['Fuso horário', loja.timezone],
    ['WhatsApp', conexao.status === 'conectado' ? `${telefone(conexao.numero ?? '')} · conectado ${dataHora(conexao.conectado_em)}` : conexao.status === 'aguardando_qr' ? 'Aguardando leitura do QR' : 'Não conectado'],
    ['Instância WhatsApp', conexao.instancia || '—'],
    ['Contatos no CRM', `${totais.contatos} (${totais.vendas} vendas concluídas)`],
    ['Mensagens registradas', String(totais.mensagens)],
  ];

  return <>
    <Link href="/admin/clientes" className="ws-text-link adm-voltar"><ChevronLeft size={14}/> Clientes</Link>
    <div className="ws-page-heading"><div><p className="ws-overline">CLIENTE</p><h1>{loja.nome} <span className={`ws-tag ${loja.ativa ? 'green' : 'red'}`}>{loja.ativa ? 'Ativo' : 'Suspenso'}</span></h1><p>ID {loja.id}</p></div><SeletorPeriodo atual={periodo} base={`/admin/lojas/${loja.id}`}/></div>

    <p style={{ marginBottom: 20 }}><Link href={`/admin/ads?loja=${loja.id}`} className="ws-text-link">Ver Ads e planejamento de mídia →</Link></p>
    <div className="adm-grade-2">
      {(['assistente', 'agente'] as const).map(o => <article className="ws-card adm-origem" key={o}>
        <div><p>{ROTULOS[o]} · {PERIODOS[periodo].toLowerCase()}</p><strong>{usd(custo(o))}</strong><small>{tokens(tk(o))} tokens{o === 'agente' && agente?.limite_mensal_usd != null ? ` · limite mensal ${usd(agente.limite_mensal_usd)}` : ''}</small></div>
      </article>)}
    </div>

    <section className="ws-card adm-secao">
      <div className="ws-card-header"><div><h2>Gasto diário com IA</h2><p>Somente esta loja.</p></div></div>
      <GraficoUso pontos={uso} desde={desde}/>
    </section>

    <div className="ws-config-grid adm-detalhe">
      {agente ? <FormAgente key={agente.atualizado_em} lojaId={loja.id} inicial={agente} modelos={modelos} lojaAtiva={loja.ativa} whatsappConectado={conexao.status === 'conectado'}/>
        : <section className="ws-card ws-form"><p>Esta loja não tem registro de agente.</p></section>}
      <div className="adm-coluna">
        {adminCompleto(papel)
          ? <FormLoja key={`${loja.ativa}-${loja.modelo_assistente}`} lojaId={loja.id} ativa={loja.ativa} observacoes={loja.observacoes_admin} modeloAssistente={loja.modelo_assistente} modelos={modelos}/>
          : <section className="ws-card">
            <div className="ws-card-header"><div><h2>Conta do cliente</h2><p>Suspender, reativar e observações internas ficam com o administrador completo.</p></div><span className={`ws-tag ${loja.ativa ? 'green' : 'red'}`}>{loja.ativa ? 'Ativo' : 'Suspenso'}</span></div>
            <dl className="adm-ficha">
              <div><dt>Modelo do Assistente ZLO</dt><dd>{loja.modelo_assistente}</dd></div>
              <div><dt>Observações internas</dt><dd>{loja.observacoes_admin || '—'}</dd></div>
            </dl>
          </section>}
        <section className="ws-card">
          <div className="ws-card-header"><div><h2>Base de conhecimento</h2><p>Entrevista, pastas e arquivos .md que a Assistente ZLO usa.</p></div><Link className="ws-button secondary" href={`/admin/lojas/${loja.id}/conhecimento`}><FolderTree size={15}/> Abrir</Link></div>
        </section>
        <section className="ws-card">
          <div className="ws-card-header"><div><h2>Informações</h2></div></div>
          <dl className="adm-ficha">{ficha.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </section>
        <section className="ws-card">
          <div className="ws-card-header"><div><h2>Equipe</h2><p>{membros.length} {membros.length === 1 ? 'pessoa' : 'pessoas'} com acesso.</p></div></div>
          <div className="ws-table-wrap"><table className="ws-table">
            <thead><tr><th>E-mail</th><th>Papel</th><th>Último acesso</th></tr></thead>
            <tbody>{membros.map(m => <tr key={m.email}><td>{m.email}</td><td>{papeis[m.papel] ?? m.papel}</td><td>{dataHora(m.ultimo_acesso)}</td></tr>)}</tbody>
          </table></div>
        </section>
      </div>
    </div>
  </>;
}
