import { Crm } from '@/components/admin/crm';
import { adminCompleto, carregarCrm, exigirAdmin } from '@/lib/admin';

export default async function CrmPage() {
  const [{ papel }, leads] = await Promise.all([exigirAdmin(), carregarCrm()]);

  return <>
    <div className="ws-page-heading"><div><p className="ws-overline">Administração</p><h1>CRM de vendas</h1><p>Pedidos de demonstração do site e prospects da ZLO, do primeiro contato ao contrato.</p></div></div>
    <Crm leads={leads} podeExcluir={adminCompleto(papel)}/>
  </>;
}
