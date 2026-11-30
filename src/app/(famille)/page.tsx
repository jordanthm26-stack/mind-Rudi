import Link from 'next/link';
import { Icon } from '@/components/icons';
import { ProgressRing } from '@/components/brand';
import { requireViewer } from '@/lib/auth';
import { flatLessons, getFamilyCohort, getVisibleCourses } from '@/lib/content';

export default async function FamilyHome() {
  const viewer = await requireViewer();
  const fam = viewer.user.family;
  const courses = await getVisibleCourses(viewer);
  const cohort = viewer.familyId ? await getFamilyCohort(viewer.familyId) : null;
  const lessons = flatLessons(courses);
  const done = lessons.filter((l) => l.progress === 'completed').length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const next = lessons.find((l) => l.progress === 'started') ?? lessons.find((l) => l.progress !== 'completed') ?? null;
  const upcoming = next ? lessons.slice(lessons.indexOf(next) + 1).filter((l) => l.progress !== 'completed').slice(0, 3) : [];
  const modules = courses.flatMap((c) => c.modules);

  return (
    <div className="grid gap-5 lg:gap-7">
      {/* En-tête */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-3">
          <span className="badge"><span className="h-1.5 w-1.5 rounded-full bg-glow shadow-[0_0_8px_#FFD84D]" />
            {viewer.isAdmin ? 'Vue formateur' : cohort ? `Cohorte ${cohort.number}` : 'Parcours MIND'}</span>
          <h1 className="h1">
            {fam ? <>Bonjour famille <span className="glow-text">{fam.familyName}</span></> : <>Bonjour <span className="glow-text">Rudi</span></>}
          </h1>
          <p className="text-ink-2 lg:text-base">
            {lessons.length === 0
              ? 'Les premiers contenus arrivent bientôt.'
              : !fam
                ? `Vous voyez la plateforme comme une famille : ${lessons.length} leçon${lessons.length > 1 ? 's' : ''} publiée${lessons.length > 1 ? 's' : ''}. Les outils de modification sont dans « Administration ».`
                : done === lessons.length
                  ? `${fam.childFirstName} a terminé toutes les leçons publiées. Bravo !`
                  : `${fam.childFirstName} a terminé ${done} leçon${done > 1 ? 's' : ''} sur ${lessons.length}.`}
          </p>
        </div>
        {/* Indicateurs rapides : seulement sur ordinateur */}
        <dl className="hidden gap-3 lg:flex">
          {[
            ['Leçons terminées', `${done}/${lessons.length}`],
            ['Modules', String(modules.length)],
            ['En cours', String(lessons.filter((l) => l.progress === 'started').length)],
          ].map(([k, v]) => (
            <div key={k} className="min-w-[132px] rounded-2xl border border-line bg-card px-4 py-3">
              <dt className="text-xs text-ink-2">{k}</dt>
              <dd className="font-[family-name:var(--font-display)] text-2xl font-extrabold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Prochain live */}
        <section className="card card-live orbit grid content-start gap-3 lg:col-span-7 lg:p-7" aria-labelledby="live-t">
          <h2 className="eyebrow">Prochain live</h2>
          <p id="live-t" className="font-[family-name:var(--font-display)] text-lg font-bold lg:text-2xl">Aucun live programmé pour l&apos;instant</p>
          <p className="max-w-[56ch] text-ink-2">
            Les lives de cohorte et les points individuels apparaîtront ici avec le bouton pour rejoindre la visio et l&apos;ajout à votre agenda.
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            <button className="btn btn-accent min-w-[220px]" disabled>
              <Icon name="video" />Rejoindre le live
            </button>
          </div>
        </section>

        {/* Progression */}
        <section className="card grid gap-5 lg:col-span-5 lg:p-7" aria-label="Progression">
          <div className="grid grid-cols-[auto_1fr] items-center gap-5">
            <ProgressRing value={pct} size={116} />
            <div>
              <h2 className="eyebrow mb-2">Progression</h2>
              <p className="text-sm text-ink-2">
                {done} leçon{done > 1 ? 's' : ''} terminée{done > 1 ? 's' : ''} sur {lessons.length}
              </p>
            </div>
          </div>
          {modules.length > 0 && (
            <ul className="grid gap-3">
              {modules.map((m) => {
                const d = m.lessons.filter((l) => l.progress === 'completed').length;
                const p = m.lessons.length ? Math.round((d / m.lessons.length) * 100) : 0;
                return (
                  <li key={m.id} className="grid gap-1.5">
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="truncate">{m.title}</span>
                      <span className="tabular-nums text-ink-2">{d}/{m.lessons.length}</span>
                    </div>
                    <div className="bar"><i style={{ width: `${p}%` }} /></div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Reprendre la formation */}
        <section className="card grid content-start gap-4 lg:col-span-7 lg:p-7" aria-labelledby="res-t">
          <h2 className="eyebrow">Reprendre la formation</h2>
          {next ? (
            <>
              <div className="flex items-center gap-4">
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[radial-gradient(circle_at_30%_30%,#F5C518,#C99700_60%,#0A1630)] shadow-[inset_0_0_0_1px_rgb(255_216_77/.35)] lg:h-24 lg:w-24">
                  <Icon name="play" size={28} />
                </div>
                <div className="min-w-0">
                  <h3 id="res-t" className="text-base font-bold lg:text-xl">{next.title}</h3>
                  <p className="text-sm text-ink-2">{next.moduleTitle}</p>
                  <p className="mt-1 flex flex-wrap gap-3 text-xs text-ink-2">
                    {next.durationMin ? <span className="inline-flex items-center gap-1"><Icon name="clock" size={14} />{next.durationMin} min</span> : null}
                    {next.pdfCount > 0 && <span className="inline-flex items-center gap-1"><Icon name="file" size={14} />{next.pdfCount} PDF</span>}
                    {next.progress === 'started' && next.positionS > 0 && <span>Reprise à {formatTime(next.positionS)}</span>}
                  </p>
                </div>
              </div>
              <Link href={`/cours/${next.id}`} className="btn btn-primary lg:w-fit lg:min-w-[260px]">
                <Icon name="play" size={16} />Reprendre la formation
              </Link>
              {upcoming.length > 0 && (
                <div className="hidden gap-2 border-t border-line pt-4 lg:grid">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">Ensuite</p>
                  {upcoming.map((l) => (
                    <Link key={l.id} href={`/cours/${l.id}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 hover:bg-card-2">
                      <span className="truncate">{l.title}</span>
                      <span className="shrink-0 text-sm text-ink-2">{l.durationMin ? `${l.durationMin} min` : ''}</span>
                    </Link>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-ink-2">{lessons.length ? 'Toutes les leçons publiées sont terminées.' : 'Aucune leçon publiée pour le moment.'}</p>
          )}
        </section>

        {/* Prochains rendez-vous */}
        <section className="grid content-start gap-3 lg:col-span-5" aria-labelledby="ag-t">
          <div className="divider"><h2 id="ag-t" className="eyebrow">Prochains rendez-vous</h2></div>
          <div className="flex gap-4 text-xs text-ink-2">
            <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-primary" />Live de cohorte</span>
            <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-accent" />Point individuel</span>
          </div>
          <div className="card text-sm text-ink-2">Aucun rendez-vous programmé. Ils s&apos;afficheront ici dès que le formateur les aura créés.</div>
        </section>
      </div>
    </div>
  );
}

function formatTime(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
