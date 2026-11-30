import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icons';
import { VideoPlayer } from '@/components/video-player';
import { requireViewer } from '@/lib/auth';
import { fileKindLabel, flatLessons, formatSize, getVisibleCourses, getVisibleLesson } from '@/lib/content';
import { signedUrl, storageConfigured } from '@/lib/storage';
import { toggleCompletedAction } from '@/app/actions/progress';

export const metadata: Metadata = { title: 'Leçon' };

/*
 * Page leçon (lecture seule pour les familles) : vidéo, texte, contenu interactif intégré et documents.
 * L'administrateur voit la même page, sans progression, avec un bouton « Modifier la leçon ».
 */
export default async function LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const viewer = await requireViewer();
  const lesson = await getVisibleLesson(lessonId, viewer);
  if (!lesson) notFound();

  const courses = await getVisibleCourses(viewer);
  const course = courses.find((c) => c.modules.some((m) => m.lessons.some((l) => l.id === lesson.id)));
  const ordered = course ? flatLessons([course]) : [];
  const idx = ordered.findIndex((l) => l.id === lesson.id);
  const prev = idx > 0 ? ordered[idx - 1] : undefined;
  const next = idx >= 0 ? ordered[idx + 1] : undefined;
  const videoUrl = lesson.videoKey && storageConfigured() ? await signedUrl(lesson.videoKey) : null;
  const done = lesson.progress === 'completed';
  const hasContent = Boolean(videoUrl || lesson.embedUrl || lesson.description || lesson.files.length);

  return (
    // Ordinateur : contenu à gauche, sommaire du cours toujours visible à droite.
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-8">
      <div className="grid content-start gap-5">
        <nav className="flex flex-wrap items-center gap-2 text-sm text-ink-2" aria-label="Fil d'Ariane">
          <Link href="/cours" className="inline-flex min-h-11 items-center gap-1 font-semibold hover:text-glow">
            <Icon name="left" size={18} />Cours
          </Link>
          <span aria-hidden="true">/</span>
          <span className="truncate">{lesson.courseTitle}</span>
          <span aria-hidden="true">/</span>
          <span className="truncate">{lesson.moduleTitle}</span>
        </nav>

        {videoUrl ? (
          viewer.familyId ? (
            <VideoPlayer src={videoUrl} lessonId={lesson.id} startAt={lesson.positionS} />
          ) : (
            <video src={videoUrl} controls playsInline preload="metadata" className="aspect-video w-full rounded-[18px] border border-line bg-black" />
          )
        ) : !lesson.embedUrl && (
          <div className="grid aspect-video w-full place-items-center rounded-[18px] border border-line bg-[radial-gradient(ellipse_at_50%_40%,#1D3A70,#0A1630_70%)] text-center">
            <div className="grid justify-items-center gap-3 px-6">
              <span className="grid h-16 w-16 place-items-center rounded-full border border-ink/40 bg-ink/10"><Icon name="video" size={26} /></span>
              <p className="text-ink-2">{hasContent ? 'Pas de vidéo pour cette leçon.' : 'Le contenu de cette leçon sera bientôt disponible.'}</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="h1 !text-2xl lg:!text-3xl">{lesson.title}</h1>
            <p className="mt-1 text-sm text-ink-2">
              {lesson.moduleTitle}{lesson.durationMin ? ` · ${lesson.durationMin} min` : ''}
              {lesson.progress === 'started' && lesson.positionS > 0 ? ' · la vidéo reprend là où elle s’est arrêtée' : ''}
            </p>
          </div>
          {viewer.isAdmin ? (
            <Link href={`/admin/lecons/${lesson.id}`} className="btn btn-primary min-w-[220px]"><Icon name="edit" />Modifier la leçon</Link>
          ) : (
            <form action={toggleCompletedAction}>
              <input type="hidden" name="lessonId" value={lesson.id} />
              <button className={`btn ${done ? 'btn-ghost' : 'btn-primary'} min-w-[240px]`} type="submit">
                <Icon name="check" />{done ? 'Terminée (rouvrir)' : 'Marquer comme terminée'}
              </button>
            </form>
          )}
        </div>

        {lesson.description && (
          <section className="card lg:p-7" aria-label="Texte de la leçon">
            <div className="max-w-[72ch] whitespace-pre-line leading-relaxed text-ink">{lesson.description}</div>
          </section>
        )}

        {lesson.embedUrl && (
          <section className="grid gap-3" aria-labelledby="int-t">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="int-t" className="eyebrow">Activité interactive</h2>
              <a href={lesson.embedUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-glow hover:underline">Ouvrir en plein écran</a>
            </div>
            {/* Contenu externe isolé dans son cadre : il n'a pas accès à la session de la plateforme. */}
            <iframe
              src={lesson.embedUrl}
              title={`Activité interactive : ${lesson.title}`}
              className="aspect-[4/3] w-full rounded-[18px] border border-line bg-white lg:aspect-video"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation"
              allow="fullscreen; autoplay; clipboard-write"
              referrerPolicy="strict-origin-when-cross-origin"
              loading="lazy"
            />
          </section>
        )}

        <section className="grid gap-3" aria-labelledby="doc-t">
          <h2 id="doc-t" className="eyebrow">Documents</h2>
          {lesson.files.length ? (
            <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {lesson.files.map((f) => (
                <li key={f.id}>
                  <a href={`/api/fichiers/${f.id}`} target="_blank" rel="noopener" className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-card p-3 transition-colors hover:border-primary">
                    <span className="rounded-md bg-glow px-1.5 py-1 font-[family-name:var(--font-display)] text-[10.5px] font-extrabold tracking-wider text-night">{fileKindLabel(f.contentType)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{f.title}</span>
                      <span className="text-xs text-ink-2">{formatSize(f.sizeBytes)} · ouvrir</span>
                    </span>
                    <Icon name="chev" className="text-ink-2" />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">Pas de document pour cette leçon.</p>
          )}
        </section>

        <div className="grid gap-3 border-t border-line pt-5 sm:grid-cols-2">
          {prev ? (
            <Link href={`/cours/${prev.id}`} className="btn btn-ghost justify-start"><Icon name="left" /><span className="truncate">{prev.title}</span></Link>
          ) : <span />}
          {next && (
            <Link href={`/cours/${next.id}`} className="btn btn-ghost justify-end"><span className="truncate">Suivante : {next.title}</span><Icon name="chev" /></Link>
          )}
        </div>
      </div>

      {/* Sommaire du cours */}
      {course && (
        <aside className="card h-fit p-0 xl:sticky xl:top-24" aria-label="Sommaire du cours">
          <details open className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 border-b border-line p-5">
              <span>
                <span className="eyebrow block">Sommaire</span>
                <span className="font-semibold">{course.title}</span>
              </span>
              <Icon name="down" className="text-ink-2 transition-transform group-open:rotate-180 xl:hidden" />
            </summary>
            <div className="grid max-h-[calc(100dvh-220px)] gap-4 overflow-y-auto p-4">
              {course.modules.map((m) => (
                <div key={m.id} className="grid gap-1">
                  <p className="px-2 text-xs font-semibold uppercase tracking-[0.1em] text-ink-2">{m.title}</p>
                  {m.lessons.map((l) => {
                    const current = l.id === lesson.id;
                    return (
                      <Link
                        key={l.id}
                        href={`/cours/${l.id}`}
                        aria-current={current ? 'page' : undefined}
                        className={`flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm ${current ? 'bg-primary/15 text-glow' : 'hover:bg-card-2'}`}
                      >
                        {l.progress === 'completed' ? (
                          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-night"><Icon name="check" size={12} /></span>
                        ) : (
                          <span className={`h-5 w-5 shrink-0 rounded-full border-[1.5px] ${l.progress === 'started' || current ? 'border-glow' : 'border-line'}`} />
                        )}
                        <span className="min-w-0 flex-1 truncate">{l.title}</span>
                        {l.durationMin ? <span className="shrink-0 text-xs text-ink-2">{l.durationMin} min</span> : null}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
          </details>
        </aside>
      )}
    </div>
  );
}
