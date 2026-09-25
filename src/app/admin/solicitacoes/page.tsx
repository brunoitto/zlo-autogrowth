import { FilaSolicitacoes } from '@/components/admin/solicitacoes';
import { carregarSolicitacoes } from '@/lib/admin';

export default async function SolicitacoesPage() {
  const solicitacoes = await carregarSolicitacoes();

  return <>
    <div className="ws-page-heading"><div><p className="ws-overline">Administração</p><h1>Solicitações</h1><p>Pedidos das lojas para a equipe ZLO. Prazo de resposta: 48h a partir da abertura.</p></div></div>
    <FilaSolicitacoes solicitacoes={solicitacoes}/>
  </>;
}
