import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { SignupForm } from './signup-form';
import { LogoMark } from '@/components/logo';

export const metadata: Metadata = { title: 'Créer un compte' };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ compte?: string }> }) {
  if (await getCurrentUser()) redirect('/');
  const admin = (await searchParams).compte === 'admin';
  return (
    // Ordinateur : présentation à gauche, formulaire à droite. Mobile : empilés.
    <main className="mx-auto grid min-h-dvh w-full max-w-[1100px] items-center gap-8 px-4 py-10 lg:grid-cols-[minmax(0,1fr)_480px] lg:gap-16 lg:px-10">
      <section className="grid gap-5">
        <div className="flex items-center gap-3">
          <LogoMark size={56} />
          <div>
            <p className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-[0.36em] glow-text">MIND</p>
            <p className="text-sm text-ink-2">by Rudi&apos;s vision</p>
          </div>
        </div>
        <h1 className="h1">{admin ? 'Créer le compte administrateur' : 'Créer le compte de votre famille'}</h1>
        <p className="max-w-[52ch] text-ink-2 lg:text-base">
          Un seul compte par famille, partagé entre les parents et le jeune. C&apos;est le parent qui crée le compte et donne son accord.
        </p>
        <ol className="hidden gap-3 text-sm lg:grid">
          {[
            ['1', 'Vous créez le compte', 'Nom de famille, prénom du jeune, email du parent et mot de passe.'],
            ['2', 'Le formateur valide', 'Votre inscription est vérifiée avant l’ouverture des cours.'],
            ['3', 'Vous accédez au parcours', 'Cours vidéo, documents PDF et suivi de la progression.'],
          ].map(([n, t, d]) => (
            <li key={n} className="flex gap-3 rounded-2xl border border-line bg-card p-4">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#4DB8FF,#0B5CD6)] font-bold text-night">{n}</span>
              <span><b className="block">{t}</b><span className="text-ink-2">{d}</span></span>
            </li>
          ))}
        </ol>
      </section>
      <SignupForm admin={admin} />
    </main>
  );
}
