import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { brandAssets } from '@/lib/brand-assets';
import { LogoMark } from '@/components/logo';
import { getCurrentUser } from '@/lib/auth';
import { welcomeAction, logoutAction } from '@/app/actions/auth';

export const metadata: Metadata = { title: 'Bienvenue' };

const errors: Record<string, string> = {
  court: 'Le mot de passe doit faire au moins 10 caractères.',
  different: 'Les deux mots de passe ne sont pas identiques.',
  consentement: 'Cochez la case de consentement parental pour accéder à la plateforme.',
};

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/connexion');
  const needsConsent = Boolean(user.family && !user.family.consentGivenAt);
  if (!user.mustChangePassword && !needsConsent) redirect(user.role === 'admin' ? '/admin' : '/');
  const { erreur } = await searchParams;

  return (
    <main className="mx-auto grid min-h-dvh max-w-[480px] content-center gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <LogoMark size={48} src={brandAssets().mark} />
        <div>
          <p className="eyebrow">Première connexion</p>
          <h1 className="h1">
            {user.family ? <>Bienvenue famille <span className="glow-text">{user.family.familyName}</span></> : 'Bienvenue'}
          </h1>
        </div>
      </div>

      <form action={welcomeAction} className="card grid gap-4">
        <p className="text-ink-2">
          Choisissez votre mot de passe personnel. Il remplace le mot de passe provisoire reçu
          {user.family ? ' et sera partagé par les parents et le jeune.' : '.'}
        </p>
        {erreur && errors[erreur] && <p className="notice notice-bad" role="alert">{errors[erreur]}</p>}
        <label className="field" htmlFor="password">
          Nouveau mot de passe (10 caractères minimum)
          <input className="input" id="password" name="password" type="password" minLength={10} autoComplete="new-password" required />
        </label>
        <label className="field" htmlFor="confirm">
          Confirmer le mot de passe
          <input className="input" id="confirm" name="confirm" type="password" minLength={10} autoComplete="new-password" required />
        </label>

        {needsConsent && (
          <label className="flex items-start gap-3 rounded-xl border border-line bg-night p-3 text-sm" htmlFor="consent">
            <input id="consent" name="consent" type="checkbox" value="oui" required className="mt-1 h-5 w-5 accent-[#F5C518]" />
            <span>
              Je suis le parent ou le représentant légal de {user.family?.childFirstName}. J&apos;accepte que MIND by Rudi&apos;s vision
              conserve son prénom et sa progression dans les cours, uniquement pour l&apos;accompagnement, comme décrit dans la{' '}
              <a href="/confidentialite" className="text-glow underline" target="_blank">politique de confidentialité</a>.
            </span>
          </label>
        )}
        <button className="btn btn-primary" type="submit">Valider et continuer</button>
      </form>
      <form action={logoutAction} className="text-center">
        <button className="text-sm text-ink-2 underline-offset-2 hover:underline" type="submit">Se déconnecter</button>
      </form>
    </main>
  );
}
