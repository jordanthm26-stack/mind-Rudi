import Link from 'next/link';
import { brandAssets } from '@/lib/brand-assets';
import { LogoMark } from './logo';

// Pages légales : textes à rédiger et faire valider par un juriste avant l'ouverture aux familles.
export function LegalPage({ title }: { title: string }) {
  return (
    <main className="mx-auto grid max-w-[760px] gap-6 px-4 py-12">
      <Link href="/" className="flex items-center gap-3"><LogoMark size={40} src={brandAssets().mark} /><span className="font-[family-name:var(--font-display)] font-bold tracking-[0.32em]">MIND</span></Link>
      <h1 className="h1">{title}</h1>
      <div className="card grid gap-3 text-ink-2">
        <p>Ce texte est en cours de rédaction.</p>
        <p>
          Éditeur : MIND by Rudi&apos;s vision · Contact : <span className="select-all text-ink">contact@institutmind.com</span>.
          Données hébergées dans l&apos;Union européenne. Aucun traceur publicitaire n&apos;est utilisé sur la plateforme.
        </p>
      </div>
    </main>
  );
}
