import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icons';
import { ConfirmSubmit } from '@/components/admin-client';
import { requireAdmin } from '@/lib/auth';
import { getAdminCourse, isUuid, type Status } from '@/lib/content';
import {
  createLessonAction, createModuleAction, deleteCourseAction, deleteLessonAction, deleteModuleAction,
  moveLessonAction, moveModuleAction, renameModuleAction, toggleLessonAction, toggleModuleAction, updateCourseAction,
} from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Modifier le cours' };

function StatusToggle({ action, id, status, what }: { action: (fd: FormData) => Promise<void>; id: string; status: Status; what: string }) {
  const pub = status === 'published';
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className={`pill min-h-8 cursor-pointer ${pub ? 'pill-ok' : 'pill-warn'}`}
        title={pub ? `Repasser ${what} en brouillon (invisible pour les familles)` : `Publier ${what} (visible par les familles)`}>
        {pub ? 'Publié' : 'Brouillon'}
      </button>
    </form>
  );
}

function Move({ action, id, dir, disabled, label }: { action: (fd: FormData) => Promise<void>; id: string; dir: 'up' | 'down'; disabled: boolean; label: string }) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="dir" value={dir} />
      <button type="submit" className="tool" disabled={disabled} aria-label={label} title={label}><Icon name={dir} size={17} /></button>
    </form>
  );
}

export default async function CourseEditor({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const course = await getAdminCourse(id);
  if (!course) notFound();
  const lessonCount = course.modules.reduce((a, m) => a + m.lessons.length, 0);

  return (
    <div className="grid gap-6">
      <nav aria-label="Fil d'Ariane">
        <Link href="/admin/cours" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-2 hover:text-glow"><Icon name="left" size={18} />Tous les cours</Link>
      </nav>

      {/* Ordinateur : programme du cours à gauche, réglages fixés à droite. */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start xl:gap-8">
        <div className="grid gap-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Programme du cours</p>
              <h1 className="h1 mt-1">{course.title}</h1>
              <p className="mt-1 text-ink-2">{course.modules.length} modules · {lessonCount} leçons</p>
            </div>
          </div>

          {course.modules.length === 0 && <div className="card text-ink-2">Aucun module. Ajoutez le premier module avec le formulaire.</div>}

          {course.modules.map((m, i) => (
            <section key={m.id} className="card grid gap-4 lg:p-6" aria-labelledby={`mod-${m.id}`}>
              <header className="flex flex-wrap items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[linear-gradient(135deg,#FFD84D,#C99700)] font-[family-name:var(--font-display)] text-sm font-extrabold text-night">{i + 1}</span>
                <details className="group min-w-[200px] flex-1">
                  <summary className="flex cursor-pointer list-none items-center gap-2">
                    <h2 id={`mod-${m.id}`} className="text-lg font-bold">{m.title}</h2>
                    <Icon name="edit" size={15} className="text-ink-2 group-open:hidden" />
                  </summary>
                  <form action={renameModuleAction} className="mt-2 flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={m.id} />
                    <input className="input max-w-[420px]" name="title" defaultValue={m.title} required maxLength={200} aria-label="Nom du module" />
                    <button className="btn btn-primary btn-sm" type="submit">Renommer</button>
                  </form>
                </details>
                <StatusToggle action={toggleModuleAction} id={m.id} status={m.status} what="le module" />
                <Move action={moveModuleAction} id={m.id} dir="up" disabled={i === 0} label="Monter le module" />
                <Move action={moveModuleAction} id={m.id} dir="down" disabled={i === course.modules.length - 1} label="Descendre le module" />
                <ConfirmSubmit action={deleteModuleAction} fields={{ id: m.id }} label="Supprimer le module" iconOnly
                  warning={`Le module et ses ${m.lessons.length} leçons (vidéos et PDF compris) seront supprimés.`} />
              </header>

              <ul className="grid gap-2">
                {m.lessons.length === 0 && <li className="text-sm text-ink-2">Aucune leçon dans ce module.</li>}
                {m.lessons.map((l, j) => (
                  <li key={l.id} className="grid items-center gap-2 rounded-xl bg-card-2 px-3 py-2.5 md:grid-cols-[minmax(0,1fr)_auto]">
                    <Link href={`/admin/lecons/${l.id}`} className="min-w-0 hover:text-glow">
                      <span className="block truncate font-semibold">{j + 1}. {l.title}</span>
                      <span className="text-xs text-ink-2">
                        {l.durationMin ? `${l.durationMin} min` : 'Durée à renseigner'} · {l.hasVideo ? 'vidéo envoyée' : 'pas de vidéo'} · {l.pdfCount} PDF
                      </span>
                    </Link>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusToggle action={toggleLessonAction} id={l.id} status={l.status} what="la leçon" />
                      <Move action={moveLessonAction} id={l.id} dir="up" disabled={j === 0} label="Monter la leçon" />
                      <Move action={moveLessonAction} id={l.id} dir="down" disabled={j === m.lessons.length - 1} label="Descendre la leçon" />
                      <Link href={`/admin/lecons/${l.id}`} className="tool" aria-label="Modifier la leçon" title="Modifier la leçon"><Icon name="edit" size={17} /></Link>
                      <ConfirmSubmit action={deleteLessonAction} fields={{ id: l.id }} label="Supprimer la leçon" iconOnly
                        warning="La leçon, sa vidéo et ses PDF seront supprimés." />
                    </div>
                  </li>
                ))}
              </ul>

              <form action={createLessonAction} className="flex flex-wrap gap-2 border-t border-line pt-4">
                <input type="hidden" name="moduleId" value={m.id} />
                <input className="input max-w-[460px] flex-1" name="title" required maxLength={200} placeholder="Titre de la nouvelle leçon" aria-label="Titre de la nouvelle leçon" />
                <button className="btn btn-ghost" type="submit"><Icon name="plus" />Ajouter une leçon</button>
              </form>
            </section>
          ))}
        </div>

        <aside className="grid gap-5 xl:sticky xl:top-24">
          <form action={createModuleAction} className="card grid gap-3">
            <h2 className="text-lg font-bold">Ajouter un module</h2>
            <input type="hidden" name="courseId" value={course.id} />
            <label className="field" htmlFor="new-module">Nom du module
              <input className="input" id="new-module" name="title" required maxLength={200} placeholder="Ex. : La visualisation" />
            </label>
            <p className="text-sm text-ink-2">Créé en brouillon : publiez-le quand ses leçons sont prêtes.</p>
            <button className="btn btn-primary" type="submit"><Icon name="plus" />Créer le module</button>
          </form>

          <form action={updateCourseAction} className="card grid gap-3">
            <h2 className="text-lg font-bold">Réglages du cours</h2>
            <input type="hidden" name="id" value={course.id} />
            <label className="field" htmlFor="c-title">Titre
              <input className="input" id="c-title" name="title" defaultValue={course.title} required maxLength={200} />
            </label>
            <label className="field" htmlFor="c-desc">Description
              <textarea className="input" id="c-desc" name="description" defaultValue={course.description} maxLength={2000} />
            </label>
            <label className="field" htmlFor="c-status">Statut
              <select className="input" id="c-status" name="status" defaultValue={course.status}>
                <option value="draft">Brouillon (invisible pour les familles)</option>
                <option value="published">Publié</option>
              </select>
            </label>
            <button className="btn btn-primary" type="submit">Enregistrer</button>
          </form>

          <div className="card grid gap-2">
            <h2 className="text-sm font-bold text-ink-2">Zone sensible</h2>
            <ConfirmSubmit action={deleteCourseAction} fields={{ id: course.id }} label="Supprimer le cours"
              warning="Tout le cours sera supprimé, avec ses modules, leçons, vidéos et PDF." />
          </div>
        </aside>
      </div>
    </div>
  );
}
