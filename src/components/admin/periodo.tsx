import Link from 'next/link';
import { PERIODOS, type Periodo } from '@/lib/admin';

/** Links em vez de estado: o período fica na URL, a página é renderizada no
 * servidor com o recorte certo e o link pode ser compartilhado. */
export function SeletorPeriodo({ atual, base }: { atual: Periodo; base: string }) {
  return <nav className="adm-filtros" aria-label="Período">
    {(Object.keys(PERIODOS) as Periodo[]).map(p => <Link key={p} href={p === 'mes' ? base : `${base}?periodo=${p}`} className={atual === p ? 'selected' : ''} aria-current={atual === p ? 'true' : undefined}>{PERIODOS[p]}</Link>)}
  </nav>;
}
