import { AdminShell } from '@/components/admin-shell';
import { requireAdmin } from '@/lib/auth';
import { logoutAction } from '@/app/actions/auth';

export const dynamic = 'force-dynamic';

// Tout l'espace /admin est protégé ici : un compte famille est redirigé vers son accueil.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return <AdminShell email={admin.email} logout={logoutAction}>{children}</AdminShell>;
}
