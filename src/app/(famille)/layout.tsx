import { AppLayout } from '@/components/app-layout';
import { requireViewer } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Familles actives ET administrateur : même interface (l'admin a en plus la section Administration).
export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  return <AppLayout viewer={viewer}>{children}</AppLayout>;
}
