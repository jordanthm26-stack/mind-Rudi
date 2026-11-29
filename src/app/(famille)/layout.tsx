import { FamilyShell } from '@/components/family-shell';
import { requireFamily } from '@/lib/auth';
import { logoutAction } from '@/app/actions/auth';

export const dynamic = 'force-dynamic';

export default async function FamilyLayout({ children }: { children: React.ReactNode }) {
  const user = await requireFamily();
  return (
    <FamilyShell familyName={user.family.familyName} childFirstName={user.family.childFirstName} logout={logoutAction}>
      {children}
    </FamilyShell>
  );
}
