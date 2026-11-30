import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { requireAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';
import { createCohortAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Cohortes' };

const errors: Record<string, string> = {
  champs: 'Vérifiez le numéro (nombre) et la date.',
  numero: 'Ce numéro de cohorte existe déjà.',
};

export default async function CohortsAdmin({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  await requireAdmin();
  const { erreur } = await searchParams;
  const cohorts = await sql<{ id: string; number: number; start_date: Date | null; members: number; courses: number }[]>`
    select c.id, c.number, c.start_date,
      (select count(*)::int from cohort_members m where m.cohort_id = c.id) as members,
      (select count(*)::int from cohort_courses cc where cc.cohort_id = c.id) as courses
    from cohorts c order by c.number desc`;
  const [next] = await sql<{ n: number }[]>`select coalesce(max(number), 0) + 1 as n from cohorts`;

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
      <div className="grid gap-4">
        <div>
          <p className="eyebrow">Administration</p>
          <h1 className="h1 mt-1">Cohortes</h1>
          <p className="mt-1 max-w-[70ch] text-ink-2">
            Une cohorte regroupe des familles qui démarrent ensemble. Un cours rattaché à une cohorte n&apos;est visible que par ses familles ;
            un cours sans cohorte est visible par toutes les familles validées.
          </p>
        </div>
        {erreur && errors[erreur] && <p className="notice notice-bad" role="alert">{errors[erreur]}</p>}
        {cohorts.length === 0 ? (
          <div className="card text-ink-2">Aucune cohorte. Créez la première avec le formulaire.</div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {cohorts.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/cohortes/${c.id}`} className="card flex items-center gap-4 transition-colors hover:border-primary">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(135deg,#FFD84D,#C99700)] font-[family-name:var(--font-display)] text-xl font-extrabold text-night">{c.number}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold">Cohorte {c.number}</span>
                    <span className="text-sm text-ink-2">
                      {c.start_date ? `Début ${new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Paris' }).format(c.start_date)} · ` : ''}
                      {c.members} famille{c.members > 1 ? 's' : ''} · {c.courses} cours
                    </span>
                  </span>
                  <Icon name="chev" className="text-ink-2" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <form action={createCohortAction} className="card grid gap-3 xl:sticky xl:top-24">
        <h2 className="text-lg font-bold">Nouvelle cohorte</h2>
        <label className="field" htmlFor="number">Numéro
          <input className="input" id="number" name="number" type="number" min={1} required defaultValue={next?.n ?? 1} />
        </label>
        <label className="field" htmlFor="startDate">Date de début
          <input className="input" id="startDate" name="startDate" type="date" />
        </label>
        <label className="field" htmlFor="description">Description (visible par les familles)
          <textarea className="input" id="description" name="description" maxLength={2000} />
        </label>
        <button className="btn btn-primary" type="submit"><Icon name="plus" />Créer la cohorte</button>
      </form>
    </div>
  );
}
