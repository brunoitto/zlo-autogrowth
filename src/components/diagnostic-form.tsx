'use client';

import { useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, ShieldCheck } from 'lucide-react';
import { submitDiagnostic, type DiagnosticLead } from '@/lib/leads';
import { qualificationQuestions, type QualificationKey } from '@/lib/lead-qualification';

export function DiagnosticForm({ title = 'Vamos conhecer sua loja.' }: { title?: string }) {
  const [overTen, setOverTen] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'ok' | 'error'>('idle');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'busy') return;
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    const lead: DiagnosticLead = {
      name: value('name'), company: value('company'), email: value('email'), phone: value('phone'), inventory: overTen === 'Não, até 10 carros' ? 'Até 20 veículos' : value('inventory'),
      role: value('role'), overTen: value('overTen'), sales: value('sales'), challenge: value('challenge'), timing: value('timing'),
    };
    setStatus('busy');
    try { await submitDiagnostic(lead); setStatus('ok'); }
    catch { setStatus('error'); }
  }
  if (status === 'ok') return <div className="diagnostic-form panel" role="status"><Check size={32}/><div className="form-heading"><span className="step-index">Próximo passo</span><h3>Recebemos o perfil da sua loja.</h3><p>Nossa equipe vai chamar você no WhatsApp para entender sua operação e combinar a demonstração.</p></div></div>;
  return <form className="diagnostic-form panel" onSubmit={submit} aria-busy={status === 'busy'}>
    <div className="form-heading"><span className="step-index">Exclusivo para lojistas · cerca de 2 minutos</span><h3>{title}</h3><p>Conte como sua loja trabalha. Assim, nossa conversa começa pelas oportunidades certas.</p></div>
    <fieldset disabled={status === 'busy'} className="qualification-fields">
      <legend>01 / Você e sua loja</legend>
      <label>Seu nome<input name="name" placeholder="Como podemos chamar você?" autoComplete="name" required minLength={2} maxLength={100}/></label>
      <label>Nome da loja<input name="company" placeholder="Nome da sua loja" autoComplete="organization" required minLength={2} maxLength={120}/></label>
      <div className="form-row"><label>WhatsApp com DDD<input name="phone" type="tel" placeholder="(11) 99999-9999" autoComplete="tel" pattern="[+0-9() .-]{10,20}" required maxLength={20}/></label><label>E-mail<input name="email" type="email" placeholder="voce@sualoja.com.br" autoComplete="email" required maxLength={254}/></label></div>
      </fieldset><fieldset disabled={status === 'busy'} className="qualification-fields"><legend>02 / O momento da sua operação</legend>
      {(Object.keys(qualificationQuestions) as QualificationKey[]).map(key => <label key={key}>{qualificationQuestions[key].label}<select name={key} defaultValue="" required onChange={key === 'overTen' ? event => setOverTen(event.target.value) : undefined}><option value="" disabled>Selecione uma opção</option>{qualificationQuestions[key].options.map(option => <option key={option}>{option}</option>)}</select></label>)}
      {overTen === 'Sim, mais de 10 carros' && <label>Qual é a faixa de estoque da loja?<select name="inventory" defaultValue="" required><option value="" disabled>Selecione</option>{['Até 20 veículos', '21 a 50 veículos', '51 a 100 veículos', 'Mais de 100 veículos'].map(option => <option key={option} value={option}>{option === 'Até 20 veículos' ? '11 a 20 veículos' : option}</option>)}</select></label>}
      <button className="button" type="submit">{status === 'busy' ? 'Enviando…' : 'Quero uma demonstração para minha loja'}<ArrowUpRight size={18}/></button>
    </fieldset>
    <p className="fine-print"><ShieldCheck size={14}/><span>Usamos suas respostas para preparar a demonstração e entrar em contato. <a href="/privacidade">Política de privacidade</a>.</span></p>
    {status === 'error' && <p className="form-feedback" role="alert">Não foi possível enviar. Confira os dados e tente novamente. Suas respostas foram mantidas.</p>}
  </form>;
}
