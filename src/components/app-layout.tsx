import { AppShell } from './app-shell';
import type { Viewer } from '@/lib/auth';
import { sql } from '@/lib/db';
import { brandAssets } from '@/lib/brand-assets';
import { logoutAction } from '@/app/actions/auth';

/** Mise en page commune : même interface pour les familles et l'administrateur. */
export async function AppLayout({ viewer, children }: { viewer: Viewer; children: React.ReactNode }) {
  let pending = 0;
  if (viewer.isAdmin) {
    const [r] = await sql<{ n: number }[]>`select count(*)::int as n from families where status = 'pending'`;
    pending = r?.n ?? 0;
  }
  return (
    <AppShell displayName={viewer.displayName} subtitle={viewer.subtitle} isAdmin={viewer.isAdmin} pendingCount={pending} markSrc={brandAssets().mark} logout={logoutAction}>
      {children}
    </AppShell>
  );
}
