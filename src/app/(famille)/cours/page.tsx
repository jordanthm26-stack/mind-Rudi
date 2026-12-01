import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { ProgressRing } from '@/components/brand';
import { requireViewer } from '@/lib/auth';
import { flatLessons, getVisibleCourses } from '@/lib/content';

export const metadata: Metadata = { title: 'Cours' };

export default async function CoursesPage() {
  const viewer = await requireViewer();
  const courses = await getVisibleCourses(viewer);

  if (courses.length === 0) {
    return (
      <div className="grid gap-4">
        <h1 className="h1">Cours</h1>
        <div className="card grid justify-items-start gap-3 text-ink-2">
          Aucun cours publié pour le moment. Revenez bientôt.
          {viewer.isAdmin && <Link href="/admin/cours" className="btn btn-primary btn-sm"><Icon name="plus" size={16} />Créer un cours</Link>}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-10">
      {courses.map((course) => {
        const lessons = flatLessons([course]);
        const done = lessons.filter((l) => l.progress === 'completed').length;
        const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
        const next = lessons.find((l) => l.progress === 'started') ?? lessons.find((l) => l.progress !== 'completed');
        return (
          // Grand écran (>= 1280 px) : résumé du cours fixé à gauche, programme à droite ; tableau détaillé à partir de 1536 px.
          <div key={course.id} className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)] xl:gap-8">
            <aside className="card grid content-start gap-5 xl:sticky xl:top-24 xl:self-start lg:p-7">
              <p className="eyebrow">Cours</p>
              <h1 className="h1 !text-2xl lg:!text-[28px]">{course.title}</h1>
              {course.description && <p className="text-ink-2">{course.description}</p>}
              <div className="flex items-center gap-4">
                <ProgressRing value={pct} size={96} label="terminé" />
                <dl className="grid gap-1 text-sm">
                  <div><dt className="inline text-ink-2">Modules : </dt><dd className="inline font-semibold">{course.modules.length}</dd></div>
                  <div><dt className="inline text-ink-2">Leçons : </dt><dd className="inline font-semibold">{lessons.length}</dd></div>
                  <div><dt className="inline text-ink-2">Terminées : </dt><dd className="inline font-semibold">{done}</dd></div>
                </dl>
              </div>
              {viewer.isAdmin && (
                <Link href={`/admin/cours/${course.id}`} className="btn btn-ghost"><Icon name="edit" size={16} />Modifier ce cours</Link>
              )}
              {next && (
                <Link href={`/cours/${next.id}`} className="btn btn-primary">
                  <Icon name="play" size={16} />{done === 0 && next.progress !== 'started' ? 'Commencer' : 'Continuer'}
                </Link>
              )}
            </aside>

            <div className="grid content-start gap-5">
              {course.modules.map((m, i) => {
                const d = m.lessons.filter((l) => l.progress === 'completed').length;
                return (
                  <section key={m.id} className="card grid gap-3 lg:p-6" aria-labelledby={`m-${m.id}`}>
                    <header className="flex flex-wrap items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-[linear-gradient(135deg,#FFD84D,#C99700)] font-[family-name:var(--font-display)] text-sm font-extrabold text-night">
                        {i + 1}
                      </span>
                      <h2 id={`m-${m.id}`} className="flex-1 text-lg font-bold">{m.title}</h2>
                      <span className="text-sm tabular-nums text-ink-2">{d}/{m.lessons.length} terminée{d > 1 ? 's' : ''}</span>
                    </header>
                    {/* Ordinateur : tableau lisible avec colonnes ; mobile : liste compacte. */}
                    <ul className="grid gap-1.5">
                      {m.lessons.map((l, j) => (
                        <li key={l.id}>
                          <Link
                            href={`/cours/${l.id}`}
                            className="grid min-h-14 grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-line bg-card-2/60 px-3 py-2.5 transition-colors hover:border-primary 2xl:grid-cols-[32px_minmax(0,1fr)_90px_80px_120px_20px] lg:px-4"
                          >
                            <StatusDot status={l.progress} />
                            <span className="min-w-0">
                              <span className="block truncate font-semibold">{j + 1}. {l.title}</span>
                              <span className="block text-xs text-ink-2 2xl:hidden">
                                {[l.durationMin ? `${l.durationMin} min` : null, l.pdfCount ? `${l.pdfCount} PDF` : null].filter(Boolean).join(' · ')}
                              </span>
                            </span>
                            <span className="hidden text-sm text-ink-2 2xl:block">{l.durationMin ? `${l.durationMin} min` : '—'}</span>
                            <span className="hidden text-sm text-ink-2 2xl:block">{l.pdfCount ? `${l.pdfCount} PDF` : '—'}</span>
                            <span className="hidden 2xl:block">
                              {l.progress === 'completed' ? <span className="pill pill-ok">Terminée</span> : l.progress === 'started' ? <span className="pill pill-info">En cours</span> : <span className="text-sm text-ink-2">À voir</span>}
                            </span>
                            <Icon name="chev" size={18} className="text-ink-2" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function StatusDot({ status }: { status: 'started' | 'completed' | null }) {
  if (status === 'completed')
    return <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-night"><Icon name="check" size={15} /></span>;
  return (
    <span className={`grid h-8 w-8 place-items-center rounded-full border-[1.5px] ${status === 'started' ? 'border-glow text-glow' : 'border-line text-ink-2'}`}>
      <Icon name="play" size={13} />
    </span>
  );
}
