import { AppLayout } from '@/components/app-layout';
import { requireAdmin, requireViewer } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Tout /admin est réservé à l'administrateur : un compte famille est renvoyé vers son accueil.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const viewer = await requireViewer();
  return <AppLayout viewer={viewer}>{children}</AppLayout>;
}
