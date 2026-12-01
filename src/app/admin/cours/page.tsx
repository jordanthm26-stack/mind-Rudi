import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { requireAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';
import { createCourseAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Cours (admin)' };

export default async function AdminCourses() {
  await requireAdmin();
  const courses = await sql<{ id: string; title: string; status: 'draft' | 'published'; modules: number; lessons: number }[]>`
    select c.id, c.title, c.status,
      (select count(*)::int from modules m where m.course_id = c.id) as modules,
      (select count(*)::int from lessons l join modules m on m.id = l.module_id where m.course_id = c.id) as lessons
    from courses c order by c.position, c.created_at`;

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
      <div className="grid gap-4">
        <div>
          <p className="eyebrow">Contenus</p>
          <h1 className="h1 mt-1">Cours</h1>
          <p className="mt-1 text-ink-2">Seuls les administrateurs voient cette page. Les familles ne voient que ce qui est publié.</p>
        </div>
        {courses.length === 0 ? (
          <div className="card text-ink-2">Aucun cours. Créez le premier avec le formulaire.</div>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {courses.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/cours/${c.id}`} className="card flex items-center gap-4 transition-colors hover:border-primary">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary/15 text-glow"><Icon name="book" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-bold">{c.title}</span>
                    <span className="text-sm text-ink-2">{c.modules} modules · {c.lessons} leçons</span>
                  </span>
                  <span className={`pill ${c.status === 'published' ? 'pill-ok' : 'pill-warn'}`}>{c.status === 'published' ? 'Publié' : 'Brouillon'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <form action={createCourseAction} className="card grid gap-3 xl:sticky xl:top-24">
        <h2 className="text-lg font-bold">Nouveau cours</h2>
        <label className="field" htmlFor="title">Titre du cours
          <input className="input" id="title" name="title" required maxLength={200} placeholder="Ex. : Le mental du compétiteur" />
        </label>
        <p className="text-sm text-ink-2">Le cours est créé en brouillon. Vous ajouterez ensuite ses modules et ses leçons.</p>
        <button className="btn btn-primary" type="submit"><Icon name="plus" />Créer le cours</button>
      </form>
    </div>
  );
}
