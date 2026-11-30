import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { requireViewer } from '@/lib/auth';
import { getFamilyCohort, getVisibleCourses } from '@/lib/content';
import { sql } from '@/lib/db';

export const metadata: Metadata = { title: 'Cohorte' };

const fmt = (d: Date) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(d);

export default async function CohortPage() {
  const viewer = await requireViewer();

  // Administrateur : aperçu de toutes les cohortes + accès à la gestion.
  if (viewer.isAdmin) {
    const cohorts = await sql<{ id: string; number: number; start_date: Date | null; members: number }[]>`
      select c.id, c.number, c.start_date, (select count(*)::int from cohort_members m where m.cohort_id = c.id) as members
      from cohorts c order by c.number desc`;
    return (
      <div className="grid gap-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="h1">Cohortes</h1>
          <Link href="/admin/cohortes" className="btn btn-primary"><Icon name="edit" />Gérer les cohortes</Link>
        </div>
        {cohorts.length === 0 ? (
          <div className="card text-ink-2">Aucune cohorte. Créez la première depuis « Gérer les cohortes ».</div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {cohorts.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/cohortes/${c.id}`} className="card grid gap-1 transition-colors hover:border-primary">
                  <span className="badge"><span className="h-1.5 w-1.5 rounded-full bg-glow" />Cohorte {c.number}</span>
                  <span className="mt-2 text-sm text-ink-2">{c.start_date ? `Début le ${fmt(c.start_date)}` : 'Date de début à définir'}</span>
                  <span className="text-sm">{c.members} famille{c.members > 1 ? 's' : ''}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const cohort = await getFamilyCohort(viewer.familyId!);
  if (!cohort) {
    return (
      <div className="grid gap-6">
        <h1 className="h1">Espace cohorte</h1>
        <div className="card grid justify-items-start gap-3 lg:p-8">
          <Icon name="users" size={28} className="text-glow" />
          <h2 className="text-lg font-bold">Vous n&apos;êtes pas encore dans une cohorte</h2>
          <p className="max-w-[60ch] text-ink-2">Le formateur vous ajoutera à votre groupe de familles. Les annonces et contenus du groupe apparaîtront ici.</p>
        </div>
      </div>
    );
  }

  const courses = await getVisibleCourses(viewer);
  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <span className="badge"><span className="h-1.5 w-1.5 rounded-full bg-glow shadow-[0_0_8px_#FFD84D]" />Cohorte {cohort.number}</span>
        <h1 className="h1">Espace cohorte</h1>
        {cohort.start_date && <p className="text-ink-2">Démarrée le {fmt(cohort.start_date)}</p>}
        {cohort.description && <p className="max-w-[70ch] whitespace-pre-line text-ink-2">{cohort.description}</p>}
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
        <section className="grid gap-3" aria-labelledby="ann-t">
          <h2 id="ann-t" className="eyebrow">Annonces</h2>
          {cohort.announcements.length === 0 ? (
            <div className="card text-ink-2">Aucune annonce pour l&apos;instant.</div>
          ) : cohort.announcements.map((a) => (
            <article key={a.id} className="card grid gap-2 lg:p-6">
              {a.pinned && <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-glow">Épinglé</span>}
              <h3 className="text-lg font-bold">{a.title}</h3>
              {a.body && <p className="whitespace-pre-line">{a.body}</p>}
              <p className="text-xs text-ink-2">{fmt(a.created_at)} · Rudi</p>
            </article>
          ))}
        </section>
        <section className="grid gap-3" aria-labelledby="cc-t">
          <h2 id="cc-t" className="eyebrow">Contenus de la cohorte</h2>
          {courses.map((c) => (
            <Link key={c.id} href="/cours" className="card flex items-center gap-3 transition-colors hover:border-primary">
              <Icon name="book" className="text-glow" />
              <span className="min-w-0 flex-1"><b className="block truncate">{c.title}</b>
                <span className="text-sm text-ink-2">{c.modules.length} modules · {c.modules.reduce((n, m) => n + m.lessons.length, 0)} leçons</span></span>
              <Icon name="chev" className="text-ink-2" />
            </Link>
          ))}
        </section>
      </div>
    </div>
  );
}
