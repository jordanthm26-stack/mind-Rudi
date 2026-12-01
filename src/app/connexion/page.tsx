import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Monogram } from '@/components/monogram';
import { LogoFull } from '@/components/logo';
import { brandAssets } from '@/lib/brand-assets';
import { getCurrentUser } from '@/lib/auth';
import { loginAction } from '@/app/actions/auth';

export const metadata: Metadata = { title: 'Connexion' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  if (await getCurrentUser()) redirect('/');
  const { erreur } = await searchParams;

  return (
    <main className="mx-auto grid min-h-dvh max-w-[420px] content-center gap-8 px-4 py-10">
      <div className="grid justify-items-center gap-3 text-center">
        <LogoFull
          width={340}
          src={brandAssets().full}
          fallback={
            <>
              <Monogram size={84} />
              <div>
                <p className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-[0.4em] glow-text">MIND</p>
                <div className="divider mt-2 text-sm text-ink-2"><span>by Rudi&apos;s vision</span></div>
              </div>
            </>
          }
        />
      </div>

      <form action={loginAction} className="card grid gap-4">
        <h1 className="text-xl font-bold">Connexion</h1>
        {erreur === 'bloque' ? (
          <p className="notice notice-bad" role="alert">Trop d&apos;essais pour cet email. Réessayez dans 15 minutes.</p>
        ) : erreur ? (
          <p className="notice notice-bad" role="alert">Email ou mot de passe incorrect. Vérifiez la saisie et réessayez.</p>
        ) : null}
        <label className="field" htmlFor="email">
          Email
          <input className="input" id="email" name="email" type="email" autoComplete="email" required />
        </label>
        <label className="field" htmlFor="password">
          Mot de passe
          <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
        </label>
        <button className="btn btn-primary" type="submit">Se connecter</button>
        <a href="/inscription" className="btn btn-ghost">Créer un compte</a>
        <p className="text-center text-sm text-ink-2">
          Mot de passe oublié ? Écrivez à <span className="select-all text-ink">contact@institutmind.com</span>
        </p>
      </form>

      <p className="text-center text-xs text-ink-2">
        <a href="/confidentialite" className="underline-offset-2 hover:underline">Confidentialité</a> ·{' '}
        <a href="/mentions-legales" className="underline-offset-2 hover:underline">Mentions légales</a>
      </p>
    </main>
  );
}
