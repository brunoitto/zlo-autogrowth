'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { ArrowUpRight, Check, Loader2, RefreshCw, Settings2, X } from 'lucide-react';
import { CampoNumero, lerNumero } from '@/components/workspace/campo-numero';
import { salvarContaAds, sincronizarAds } from '@/lib/acoes/ads';
import type { ContaAds } from '@/lib/ads';

export function GestaoAds({ loja, conta, configurado }: { loja: string; conta: ContaAds | null; configurado: boolean }) {
  const [aberto, setAberto] = useState(!conta);
  const [pendente, iniciar] = useTransition();
  const [retorno, setRetorno] = useState<{ ok: boolean; texto: string } | null>(null);
  function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const meta = String(f.get('meta') ?? '');
    iniciar(async () => {
      const r = await salvarContaAds(loja, { conta: String(f.get('conta') ?? '').replace(/^act_/, '').trim(), meta: meta ? lerNumero(meta) : null, observacoes: String(f.get('observacoes') ?? '') });
      setRetorno({ ok: r.ok, texto: r.ok ? 'Conta e planejamento salvos.' : r.erro });
      if (r.ok) setAberto(false);
    });
  }
  return <section className="ws-card ads-gestao">
    <div className="ads-gestao-topo"><div><p className="ws-overline">GESTÃO · EQUIPE ZLO</p><h2>Conta de anúncios da loja</h2></div><div className="ads-acoes"><button type="button" className="ws-button secondary" onClick={() => setAberto(!aberto)}><Settings2 size={15}/>{aberto ? 'Fechar ajustes' : 'Gerenciar conta'}</button><button type="button" className="ws-button" disabled={pendente || !conta || !configurado} onClick={() => iniciar(async () => { const r = await sincronizarAds(loja); setRetorno({ ok: r.ok, texto: r.ok ? 'Métricas sincronizadas com a Meta.' : r.erro }); })}>{pendente ? <Loader2 className="ws-girando" size={15}/> : <RefreshCw size={15}/>}Sincronizar métricas</button>{conta && <a href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${conta.conta_id}`} target="_blank" rel="noopener noreferrer" className="ws-text-link">Abrir no Meta Ads <ArrowUpRight size={14}/></a>}</div></div>
    {!configurado && <p className="ws-info">A conexão automática ainda precisa ser configurada pela equipe ZLO. Você já pode vincular a conta e definir o planejamento.</p>}
    {retorno && <p className={retorno.ok ? 'ws-hint' : 'ws-erro'} role="status">{retorno.texto}</p>}
    {aberto && <form className="ws-form ads-form" onSubmit={salvar}><div className="ws-form-row"><label>ID da conta de anúncios<input name="conta" required pattern="(act_)?[0-9]{5,30}" defaultValue={conta?.conta_id ?? ''} readOnly={Boolean(conta)} placeholder="123456789012345"/><small>Encontre o ID no Gerenciador de Anúncios da Meta.</small></label><label>Meta mensal de investimento ({conta?.moeda ?? 'BRL'})<CampoNumero name="meta" inicial={conta?.meta_mensal ?? ''} decimal required={false}/><small>Planejamento interno; não altera o orçamento na Meta.</small></label></div><label>Observações para o lojista<textarea name="observacoes" rows={3} maxLength={2000} defaultValue={conta?.observacoes ?? ''} placeholder="Resumo da estratégia, próximos passos e observações da equipe."/></label><div className="ads-acoes"><button className="ws-button" disabled={pendente} type="submit"><Check size={15}/>Salvar planejamento</button><button className="ws-button secondary" type="button" onClick={() => setAberto(false)}><X size={15}/>Cancelar</button></div></form>}
  </section>;
}
