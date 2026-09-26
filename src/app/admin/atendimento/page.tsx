import { adminCompleto, exigirAdmin } from '@/lib/admin';
import { AtendimentoAdmin } from '@/components/admin/atendimento';

export default async function AtendimentoPage() {
  const { user, papel } = await exigirAdmin();
  return <><div className="ws-page-heading"><div><p className="ws-overline">Comercial ZLO</p><h1>Atendimento</h1><p>Converse com leads e lojistas sobre o sistema, marketing e serviços da ZLO.</p></div></div>
    <AtendimentoAdmin usuario={user.email ?? ''} podeConectar={adminCompleto(papel)}/></>;
}
