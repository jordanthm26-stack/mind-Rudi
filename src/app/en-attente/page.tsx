import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Icon } from '@/components/icons';
import { brandAssets } from '@/lib/brand-assets';
import { LogoMark } from '@/components/logo';
import { getCurrentUser } from '@/lib/auth';
import { logoutAction } from '@/app/actions/auth';

export const metadata: Metadata = { title: 'Inscription en attente' };

export default async function PendingPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/connexion');
  if (!user.family || user.family.status !== 'pending') redirect('/');
  return (
    <main className="mx-auto grid min-h-dvh max-w-[560px] content-center gap-6 px-4 py-10">
      <div className="flex items-center gap-3"><LogoMark size={48} src={brandAssets().mark} /><span className="font-[family-name:var(--font-display)] font-bold tracking-[0.32em]">MIND</span></div>
      <div className="card card-live orbit grid gap-4 lg:p-8">
        <Icon name="clock" size={30} className="text-glow" />
        <h1 className="h1">Merci, famille <span className="glow-text">{user.family.familyName}</span></h1>
        <p className="text-ink-2">
          Votre compte est créé. Le formateur doit maintenant valider votre inscription avant l&apos;ouverture des cours.
          Revenez vous connecter avec <span className="text-ink">{user.email}</span> : l&apos;accès s&apos;ouvrira dès la validation.
        </p>
        <p className="text-sm text-ink-2">Une question ? <span className="select-all text-ink">contact@institutmind.com</span></p>
        <form action={logoutAction}><button className="btn btn-ghost btn-sm" type="submit"><Icon name="logout" size={16} />Se déconnecter</button></form>
      </div>
    </main>
  );
}
