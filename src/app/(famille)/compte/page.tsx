import type { Metadata } from 'next';
import { Icon } from '@/components/icons';
import { PasswordForm } from '@/components/password-form';
import { requireViewer } from '@/lib/auth';
import { logoutAction } from '@/app/actions/auth';

export const metadata: Metadata = { title: 'Compte' };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string }> }) {
  const viewer = await requireViewer();
  const user = viewer.user;
  const sp = await searchParams;
  const fam = user.family;
  const consent = fam?.consentGivenAt
    ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(fam.consentGivenAt)
    : null;

  return (
    <div className="grid gap-6">
      <h1 className="h1">Compte</h1>
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        <section className="card grid content-start gap-1 lg:p-7" aria-label="Informations">
          <h2 className="eyebrow mb-2">{fam ? 'Famille' : 'Compte administrateur'}</h2>
          {fam && <Row icon="users" title={`Famille ${fam.familyName}`} sub={`Jeune accompagné : ${fam.childFirstName}`} />}
          <Row icon="mail" title={user.email} sub={fam ? 'Identifiant du compte (parent titulaire)' : 'Accès complet à l’administration'} />
          {fam && <Row icon="shield" title="Consentement parental" sub={consent ? `Donné le ${consent}` : 'Non donné'} />}
          <form action={logoutAction} className="pt-3">
            <button type="submit" className="btn btn-ghost btn-sm"><Icon name="logout" size={16} />Se déconnecter de cet appareil</button>
          </form>
        </section>
        <section className="card grid content-start gap-4 lg:p-7" aria-labelledby="pwd-t">
          <h2 id="pwd-t" className="eyebrow">Changer le mot de passe</h2>
          <PasswordForm erreur={sp.erreur} ok={sp.ok === 'motdepasse'} />
        </section>
        {fam && <section className="card grid content-start gap-2 lg:col-span-2 lg:p-7">
          <h2 className="eyebrow">Facturation</h2>
          <p className="text-ink-2">Le paiement en ligne et les factures arriveront prochainement dans cet espace.</p>
        </section>}
      </div>
      <p className="text-center text-xs text-ink-2">
        <a href="/confidentialite" className="hover:underline">Confidentialité</a> · <a href="/cgv" className="hover:underline">CGV</a> ·{' '}
        <a href="/mentions-legales" className="hover:underline">Mentions légales</a>
      </p>
    </div>
  );
}

function Row({ icon, title, sub }: { icon: 'users' | 'mail' | 'shield'; title: string; sub: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-line py-3 last:border-0">
      <Icon name={icon} className="text-glow" />
      <div className="min-w-0">
        <p className="truncate">{title}</p>
        <p className="text-sm text-ink-2">{sub}</p>
      </div>
    </div>
  );
}
