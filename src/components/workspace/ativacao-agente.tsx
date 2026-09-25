'use client';

import { useEffect, useState } from 'react';
import { Bot, Loader2 } from 'lucide-react';

export function AtivacaoAgente({ ativo, alteradoEm, desabilitado, salvando, alternar }: {
  ativo: boolean; alteradoEm?: string | null; desabilitado: boolean; salvando: boolean; alternar: () => void;
}) {
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => {
    const timer = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const limite = alteradoEm ? new Date(alteradoEm).getTime() + 5 * 60_000 : 0;
  const restante = Math.max(0, Math.ceil((limite - (agora ?? 0)) / 1000));
  const bloqueado = restante > 0;
  const contagem = agora === null ? '…' : `${Math.floor(restante / 60)}:${String(restante % 60).padStart(2, '0')}`;

  return <>
    <button type="button" className="ws-button" disabled={desabilitado || salvando || bloqueado} onClick={alternar} aria-describedby="agente-intervalo">
      {salvando ? <Loader2 size={16} className="ws-girando"/> : <Bot size={16}/>}
      {ativo ? 'Desativar agente' : 'Ativar agente'}{bloqueado && ` · ${contagem}`}
    </button>
    <p className="ws-hint" id="agente-intervalo">{bloqueado
      ? `Aguarde ${contagem} para alterar novamente. O agente está ${ativo ? 'ativo' : 'desativado'}.`
      : 'A mudança é imediata. Após ativar ou desativar, aguarde 5 minutos para alterar novamente.'}</p>
  </>;
}
