import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/shell';
import { exigirAdmin } from '@/lib/admin';
import '../dashboard/workspace.css';
import '../dashboard/conhecimento.css';
import './admin.css';

export const metadata: Metadata = { title: 'Admin | ZLO AutoGrowth', robots: { index: false, follow: false } };

/** O layout barra quem não é admin, mas cada página e cada action chama
 * exigirAdmin de novo: layouts não re-renderizam em toda navegação e não
 * protegem Server Actions. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { user, papel } = await exigirAdmin();
  return <AdminShell email={user.email ?? ''} papel={papel}>{children}</AdminShell>;
}
