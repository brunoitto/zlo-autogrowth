'use client';

import { useState } from 'react';
import { CampoNumero } from './campo-numero';
import type { Contact } from './data';

export function EntradaOportunidade({ contato }: { contato: Contact | null }) {
  const [troca, setTroca] = useState(contato?.hasTradeIn == null ? '' : contato.hasTradeIn ? 'sim' : 'nao');

  return <>
    <div className="ws-form-row">
      <label>Tem veículo na troca?
        <select name="hasTradeIn" value={troca} onChange={e => setTroca(e.target.value)}>
          <option value="">Não informado</option>
          <option value="sim">Sim</option>
          <option value="nao">Não</option>
        </select>
      </label>
      <label>Entrada em dinheiro (R$)
        <CampoNumero name="downPayment" inicial={contato?.downPayment ?? ''} decimal required={false} maximo={9999999999.99}/>
      </label>
    </div>
    <label style={troca !== 'sim' ? { display: 'none' } : undefined}>Veículo de entrada
      <input name="tradeInVehicle" disabled={troca !== 'sim'} maxLength={160} defaultValue={contato?.tradeInVehicle ?? ''} placeholder="Ex.: Chevrolet Onix LT 2020"/>
    </label>
    <p className="ws-hint">Informe a entrada em dinheiro separadamente do veículo na troca. Os dois podem ser combinados.</p>
  </>;
}
