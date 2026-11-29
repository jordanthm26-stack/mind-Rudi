import type { Metadata } from 'next';
import { Icon } from '@/components/icons';
import { requireFamily } from '@/lib/auth';

export const metadata: Metadata = { title: 'Cohorte' };

export default async function CohortPage() {
  await requireFamily();
  return (
    <div className="grid gap-6">
      <h1 className="h1">Espace cohorte</h1>
      <div className="card grid justify-items-start gap-3 lg:p-8">
        <Icon name="users" size={28} className="text-glow" />
        <h2 className="text-lg font-bold">Votre cohorte arrive bientôt</h2>
        <p className="max-w-[60ch] text-ink-2">
          Les annonces du formateur et les contenus propres à votre groupe de familles s&apos;afficheront ici.
        </p>
      </div>
    </div>
  );
}
