import type { Metadata } from 'next';
import { Icon } from '@/components/icons';
import { requireFamily } from '@/lib/auth';

export const metadata: Metadata = { title: 'Calendrier' };

export default async function CalendarPage() {
  const user = await requireFamily();
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="h1">Calendrier</h1>
        <p className="mt-1 text-ink-2">Les rendez-vous de la famille {user.family.familyName}.</p>
      </div>
      <div className="card grid justify-items-start gap-3 lg:p-8">
        <Icon name="cal" size={28} className="text-glow" />
        <h2 className="text-lg font-bold">Aucun rendez-vous pour le moment</h2>
        <p className="max-w-[60ch] text-ink-2">
          Les lives de cohorte et les points individuels apparaîtront ici, avec un rappel par email et l&apos;ajout à votre agenda (.ics).
        </p>
      </div>
    </div>
  );
}
