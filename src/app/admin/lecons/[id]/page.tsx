import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icons';
import { ConfirmSubmit, Uploader } from '@/components/admin-client';
import { requireAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';
import { fileKindLabel, formatSize, isUuid } from '@/lib/content';
import { signedUrl, storageConfigured } from '@/lib/storage';
import { deleteFileAction, deleteLessonAction, removeVideoAction, setEmbedAction, updateLessonAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Modifier la leçon' };

export default async function LessonEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();
  const [lesson] = await sql<{
    id: string; title: string; description: string; duration_min: number | null; status: 'draft' | 'published';
    video_key: string | null; video_name: string | null; embed_url: string | null; visible: boolean; module_title: string; course_id: string; course_title: string;
  }[]>`
    select l.id, l.title, l.description, l.duration_min, l.status, l.video_key, l.video_name, l.embed_url,
           (l.status = 'published' and m.status = 'published' and c.status = 'published') as visible,
           m.title as module_title, c.id as course_id, c.title as course_title
    from lessons l join modules m on m.id = l.module_id join courses c on c.id = m.course_id where l.id = ${id}`;
  if (!lesson) notFound();
  const files = await sql<{ id: string; title: string; size_bytes: string; content_type: string }[]>`
    select id, title, size_bytes, content_type from lesson_files where lesson_id = ${id} order by position, created_at`;
  const storageOk = storageConfigured();
  const videoUrl = lesson.video_key && storageOk ? await signedUrl(lesson.video_key) : null;

  return (
    <div className="grid gap-6">
      <nav className="flex flex-wrap items-center gap-2 text-sm text-ink-2" aria-label="Fil d'Ariane">
        <Link href={`/admin/cours/${lesson.course_id}`} className="inline-flex min-h-11 items-center gap-1 font-semibold hover:text-glow">
          <Icon name="left" size={18} />{lesson.course_title}
        </Link>
        <span aria-hidden="true">/</span><span>{lesson.module_title}</span>
      </nav>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="h1">{lesson.title}</h1>
        <span className={`pill ${lesson.status === 'published' ? 'pill-ok' : 'pill-warn'}`}>{lesson.status === 'published' ? 'Publiée' : 'Brouillon'}</span>
        {lesson.visible
          ? <Link href={`/cours/${lesson.id}`} className="btn btn-ghost btn-sm">Voir comme une famille</Link>
          : lesson.status === 'published' && <span className="text-sm text-ink-2">Invisible pour les familles tant que le module et le cours ne sont pas publiés.</span>}
      </div>
      {!storageOk && (
        <p className="notice notice-bad">Le stockage des fichiers n&apos;est pas encore configuré : l&apos;envoi de vidéos et de PDF est désactivé.</p>
      )}

      {/* Ordinateur : médias à gauche (vidéo + PDF), informations de la leçon à droite. */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start xl:gap-8">
        <div className="grid gap-6">
          <section className="card grid gap-4 lg:p-6" aria-labelledby="v-t">
            <h2 id="v-t" className="eyebrow">Vidéo</h2>
            {videoUrl ? (
              <>
                <video src={videoUrl} controls preload="metadata" className="aspect-video w-full rounded-2xl border border-line bg-black" />
                <p className="text-sm text-ink-2">Fichier : {lesson.video_name}</p>
              </>
            ) : (
              <div className="grid aspect-video w-full place-items-center rounded-2xl border border-dashed border-line text-ink-2">Aucune vidéo pour cette leçon</div>
            )}
            {storageOk && (
              <div className="flex flex-wrap items-start gap-3">
                <Uploader lessonId={lesson.id} kind="video" label={lesson.video_key ? 'Remplacer la vidéo' : 'Envoyer la vidéo'} />
                {lesson.video_key && <ConfirmSubmit action={removeVideoAction} fields={{ id: lesson.id }} label="Retirer la vidéo" confirmLabel="Retirer définitivement" />}
              </div>
            )}
            <p className="text-xs text-ink-2">MP4 (H.264) recommandé, 4 Go maximum. L&apos;envoi peut prendre plusieurs minutes : gardez la page ouverte.</p>
          </section>

          <section className="card grid gap-4 lg:p-6" aria-labelledby="p-t">
            <h2 id="p-t" className="eyebrow">Documents (PDF, images, audio)</h2>
            {files.length === 0 ? (
              <p className="text-sm text-ink-2">Aucun document.</p>
            ) : (
              <ul className="grid gap-2 lg:grid-cols-2">
                {files.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 rounded-xl bg-card-2 p-3">
                    <span className="rounded-md bg-glow px-1.5 py-1 font-[family-name:var(--font-display)] text-[10.5px] font-extrabold text-night">{fileKindLabel(f.content_type)}</span>
                    <a href={`/api/fichiers/${f.id}`} className="min-w-0 flex-1 hover:text-glow">
                      <span className="block truncate font-semibold">{f.title}</span>
                      <span className="text-xs text-ink-2">{formatSize(Number(f.size_bytes))}</span>
                    </a>
                    <ConfirmSubmit action={deleteFileAction} fields={{ id: f.id }} label={`Supprimer ${f.title}`} iconOnly confirmLabel="Supprimer" />
                  </li>
                ))}
              </ul>
            )}
            {storageOk && <Uploader lessonId={lesson.id} kind="pdf" label="Ajouter des documents" />}
          </section>

          <section className="card grid gap-4 lg:p-6" aria-labelledby="i-t">
            <h2 id="i-t" className="eyebrow">Contenu interactif</h2>
            <p className="text-sm text-ink-2">
              Quiz, exercice ou présentation interactive (Genially, H5P, Canva, Google Forms, Typeform…). Collez le lien de partage
              ou le code d&apos;intégration (&lt;iframe…&gt;) : la plateforme l&apos;affiche dans la leçon. Laissez vide pour le retirer.
            </p>
            <form action={setEmbedAction} className="grid gap-3">
              <input type="hidden" name="id" value={lesson.id} />
              <label className="sr-only" htmlFor="embedUrl">Lien ou code d&apos;intégration</label>
              <textarea className="input !min-h-[72px] font-mono text-sm" id="embedUrl" name="embedUrl" defaultValue={lesson.embed_url ?? ''} placeholder="https://view.genial.ly/..." />
              <button type="submit" className="btn btn-primary w-fit">Enregistrer le contenu interactif</button>
            </form>
            {lesson.embed_url && (
              <iframe src={lesson.embed_url} title="Aperçu du contenu interactif" className="aspect-video w-full rounded-2xl border border-line bg-white"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-presentation" loading="lazy" />
            )}
          </section>
        </div>

        <aside className="grid gap-5 xl:sticky xl:top-24">
          <form action={updateLessonAction} className="card grid gap-3">
            <h2 className="text-lg font-bold">Informations</h2>
            {sp.ok && <p className="notice notice-ok" role="status">Leçon enregistrée.</p>}
            {sp.erreur === 'lien' && <p className="notice notice-bad" role="alert">Le lien du contenu interactif doit commencer par https://</p>}
            {sp.erreur && sp.erreur !== 'lien' && <p className="notice notice-bad" role="alert">Vérifiez les champs : titre obligatoire, durée en minutes (nombre).</p>}
            <input type="hidden" name="id" value={lesson.id} />
            <label className="field" htmlFor="l-title">Titre
              <input className="input" id="l-title" name="title" defaultValue={lesson.title} required maxLength={200} />
            </label>
            <label className="field" htmlFor="l-desc">Texte de la leçon (affiché sous la vidéo)
              <textarea className="input" id="l-desc" name="description" defaultValue={lesson.description} maxLength={5000} rows={10} />
            </label>
            <label className="field" htmlFor="l-dur">Durée (minutes)
              <input className="input" id="l-dur" name="duration" inputMode="numeric" pattern="[0-9]*" maxLength={3} defaultValue={lesson.duration_min ?? ''} />
            </label>
            <label className="field" htmlFor="l-status">Statut
              <select className="input" id="l-status" name="status" defaultValue={lesson.status}>
                <option value="draft">Brouillon (invisible pour les familles)</option>
                <option value="published">Publiée</option>
              </select>
            </label>
            <button className="btn btn-primary" type="submit">Enregistrer</button>
          </form>
          <div className="card grid gap-2">
            <h2 className="text-sm font-bold text-ink-2">Zone sensible</h2>
            <ConfirmSubmit action={deleteLessonAction} fields={{ id: lesson.id, back: 'course' }} label="Supprimer la leçon"
              warning="La leçon, sa vidéo, ses PDF et la progression des familles seront supprimés." />
          </div>
        </aside>
      </div>
    </div>
  );
}
