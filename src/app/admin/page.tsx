import Link from 'next/link';
import { Icon } from '@/components/icons';
import { requireAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';

export default async function AdminDashboard() {
  await requireAdmin();
  const [stats] = await sql<{ families: number; pending: number; inactive: number; never: number; courses: number; lessons: number; drafts: number }[]>`
    select
      (select count(*)::int from families) as families,
      (select count(*)::int from families where status = 'pending') as pending,
      (select count(*)::int from families f join users u on u.id = f.user_id where u.last_seen_at < now() - interval '14 days') as inactive,
      (select count(*)::int from families f join users u on u.id = f.user_id where u.last_seen_at is null) as never,
      (select count(*)::int from courses) as courses,
      (select count(*)::int from lessons where status = 'published') as lessons,
      (select count(*)::int from lessons where status = 'draft') as drafts`;
  const families = await sql<{ id: string; family_name: string; child_first_name: string; last_seen_at: Date | null; done: number }[]>`
    select f.id, f.family_name, f.child_first_name, u.last_seen_at,
           (select count(*)::int from lesson_progress p where p.family_id = f.id and p.status = 'completed') as done
    from families f join users u on u.id = f.user_id
    order by u.last_seen_at desc nulls last limit 8`;
  const s = stats!;

  const kpis = [
    { label: 'Familles', value: s.families, hint: 'comptes créés', tone: '' },
    { label: 'Inscriptions à valider', value: s.pending, hint: 'familles inscrites en ligne', tone: s.pending ? 'text-accent' : '' },
    { label: 'Familles inactives', value: s.inactive, hint: 'aucune connexion depuis 14 jours', tone: s.inactive ? 'text-warn' : '' },
    { label: 'Leçons publiées', value: s.lessons, hint: `${s.drafts} en brouillon · ${s.courses} cours`, tone: '' },
  ];

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Espace formateur</p>
          <h1 className="h1 mt-1">Tableau de bord</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/familles" className="btn btn-ghost"><Icon name="plus" />Nouvelle famille</Link>
          <Link href="/admin/cours" className="btn btn-primary"><Icon name="book" />Gérer les cours</Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="card">
            <p className="text-sm text-ink-2">{k.label}</p>
            <p className={`font-[family-name:var(--font-display)] text-3xl font-extrabold tabular-nums ${k.tone}`}>{k.value}</p>
            <p className="text-xs text-ink-2">{k.hint}</p>
          </div>
        ))}
      </div>

      <section className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 className="eyebrow">Dernières connexions</h2>
          <Link href="/admin/familles" className="text-sm font-semibold text-glow hover:underline">Toutes les familles</Link>
        </div>
        {families.length === 0 ? (
          <div className="card text-ink-2">Aucune famille pour l&apos;instant. Créez le premier compte depuis « Familles ».</div>
        ) : (
          <div className="overflow-x-auto rounded-[18px] border border-line bg-card">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.1em] text-ink-2">
                <tr><th className="px-5 py-3 font-semibold">Famille</th><th className="px-5 py-3 font-semibold">Jeune</th><th className="px-5 py-3 font-semibold">Leçons terminées</th><th className="px-5 py-3 font-semibold">Dernière connexion</th></tr>
              </thead>
              <tbody>
                {families.map((f) => (
                  <tr key={f.id} className="border-t border-line hover:bg-primary/5">
                    <td className="px-5 py-3"><Link href={`/admin/familles/${f.id}`} className="font-semibold hover:text-glow">{f.family_name}</Link></td>
                    <td className="px-5 py-3">{f.child_first_name}</td>
                    <td className="px-5 py-3 tabular-nums">{f.done}</td>
                    <td className="px-5 py-3 text-ink-2">{f.last_seen_at ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(f.last_seen_at) : 'Jamais'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
