import type { Metadata } from 'next';
import { PasswordForm } from '@/components/password-form';
import { requireAdmin } from '@/lib/auth';

export const metadata: Metadata = { title: 'Mon compte' };

export default async function AdminAccount({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  return (
    <div className="grid max-w-[560px] gap-6">
      <div>
        <p className="eyebrow">Mon compte</p>
        <h1 className="h1 mt-1">{me.email}</h1>
      </div>
      <section className="card grid gap-3">
        <h2 className="text-lg font-bold">Changer le mot de passe</h2>
        <PasswordForm erreur={sp.erreur} ok={sp.ok === 'motdepasse'} />
      </section>
    </div>
  );
}
