import { Info } from 'lucide-react';
import { FormModelo } from '@/components/admin/formularios';
import { carregarModelos } from '@/lib/admin';

export default async function ModelosPage() {
  const modelos = await carregarModelos();

  return <>
    <div className="ws-page-heading"><div><p className="ws-overline">ZLO AUTOGROWTH / ADMINISTRAÇÃO</p><h1>Modelos e preços</h1><p>Preço por milhão de tokens usado para calcular o gasto de cada chamada de IA.</p></div></div>
    <div className="ws-info"><Info size={18}/><p>O custo é gravado no momento da chamada. Alterar um preço aqui vale para as próximas chamadas e não recalcula o histórico. Confira os valores na página de preços do provedor antes de mudar.</p></div>
    <section className="ws-card adm-secao adm-modelos">
      {modelos.map(m => <FormModelo key={`${m.id}-${m.atualizado_em}`} modelo={m}/>)}
      <h2 className="adm-subtitulo">Adicionar modelo</h2>
      <FormModelo/>
    </section>
  </>;
}
