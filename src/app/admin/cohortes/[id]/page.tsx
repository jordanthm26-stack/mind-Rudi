import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icons';
import { ConfirmSubmit } from '@/components/admin-client';
import { requireAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';
import { isUuid } from '@/lib/content';
import {
  addAnnouncementAction, addCohortMemberAction, deleteAnnouncementAction, deleteCohortAction, duplicateCohortAction,
  removeCohortMemberAction, setCohortCoursesAction, updateCohortAction,
} from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Cohorte' };

const fmtDate = (d: Date) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Paris' }).format(d);
const isoDate = (d: Date | null) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '');
const notices: Record<string, [string, string]> = {
  '1': ['ok', 'Cohorte enregistrée.'],
  duplique: ['ok', 'Cohorte dupliquée : cours associés copiés, sans les familles ni les annonces.'],
  champs: ['bad', 'Vérifiez le numéro (nombre) et la date.'],
  numero: ['bad', 'Ce numéro de cohorte existe déjà.'],
};

export default async function CohortEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();
  const [c] = await sql<{ id: string; number: number; start_date: Date | null; description: string }[]>`
    select id, number, start_date, description from cohorts where id = ${id}`;
  if (!c) notFound();

  const [courses, members, candidates, announcements] = await Promise.all([
    sql<{ id: string; title: string; status: string; linked: boolean }[]>`
      select co.id, co.title, co.status, exists (select 1 from cohort_courses cc where cc.cohort_id = ${id} and cc.course_id = co.id) as linked
      from courses co order by co.position, co.created_at`,
    sql<{ family_id: string; family_name: string; child_first_name: string; email: string }[]>`
      select f.id as family_id, f.family_name, f.child_first_name, u.email from cohort_members m
      join families f on f.id = m.family_id join users u on u.id = f.user_id where m.cohort_id = ${id} order by f.family_name`,
    sql<{ id: string; family_name: string; cohort_number: number | null }[]>`
      select f.id, f.family_name, c2.number as cohort_number from families f
      left join cohort_members m on m.family_id = f.id left join cohorts c2 on c2.id = m.cohort_id
      where m.cohort_id is distinct from ${id} and f.status = 'active' order by f.family_name`,
    sql<{ id: string; title: string; body: string; pinned: boolean; created_at: Date }[]>`
      select id, title, body, pinned, created_at from announcements where cohort_id = ${id} order by pinned desc, created_at desc`,
  ]);
  const notice = notices[sp.ok ?? sp.erreur ?? ''];

  return (
    <div className="grid gap-6">
      <Link href="/admin/cohortes" className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-ink-2 hover:text-glow"><Icon name="left" size={18} />Toutes les cohortes</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="h1">Cohorte {c.number}</h1>
        {c.start_date && <span className="badge">Début {fmtDate(c.start_date)}</span>}
      </div>
      {notice && <p className={`notice ${notice[0] === 'ok' ? 'notice-ok' : 'notice-bad'}`} role="status">{notice[1]}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start">
        <div className="grid gap-6">
          {/* Familles */}
          <section className="card grid gap-4 lg:p-6" aria-labelledby="fam-t">
            <h2 id="fam-t" className="text-lg font-bold">Familles ({members.length})</h2>
            {members.length === 0 ? <p className="text-sm text-ink-2">Aucune famille dans cette cohorte.</p> : (
              <ul className="grid gap-2 lg:grid-cols-2">
                {members.map((m) => (
                  <li key={m.family_id} className="flex items-center gap-3 rounded-xl bg-card-2 p-3">
                    <Link href={`/admin/familles/${m.family_id}`} className="min-w-0 flex-1 hover:text-glow">
                      <span className="block truncate font-semibold">Famille {m.family_name}</span>
                      <span className="block truncate text-xs text-ink-2">{m.child_first_name} · {m.email}</span>
                    </Link>
                    <ConfirmSubmit action={removeCohortMemberAction} fields={{ id: c.id, familyId: m.family_id }} label="Retirer de la cohorte" iconOnly confirmLabel="Retirer" />
                  </li>
                ))}
              </ul>
            )}
            {candidates.length > 0 && (
              <form action={addCohortMemberAction} className="flex flex-wrap gap-2 border-t border-line pt-4">
                <input type="hidden" name="id" value={c.id} />
                <label className="sr-only" htmlFor="familyId">Famille à ajouter</label>
                <select className="input max-w-[420px] flex-1" id="familyId" name="familyId" required defaultValue="">
                  <option value="" disabled>Choisir une famille…</option>
                  {candidates.map((f) => (
                    <option key={f.id} value={f.id}>Famille {f.family_name}{f.cohort_number ? ` (actuellement cohorte ${f.cohort_number})` : ''}</option>
                  ))}
                </select>
                <button type="submit" className="btn btn-primary"><Icon name="plus" />Ajouter</button>
              </form>
            )}
          </section>

          {/* Cours associés */}
          <form action={setCohortCoursesAction} className="card grid gap-4 lg:p-6" aria-labelledby="crs-t">
            <input type="hidden" name="id" value={c.id} />
            <h2 id="crs-t" className="text-lg font-bold">Cours de la cohorte</h2>
            {courses.length === 0 ? <p className="text-sm text-ink-2">Aucun cours. Créez-en un dans « Gérer les cours ».</p> : (
              <ul className="grid gap-2 lg:grid-cols-2">
                {courses.map((co) => (
                  <li key={co.id}>
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-card-2 px-3" htmlFor={`co-${co.id}`}>
                      <input id={`co-${co.id}`} type="checkbox" name="courseId" value={co.id} defaultChecked={co.linked} className="h-5 w-5 accent-[#F5C518]" />
                      <span className="flex-1">{co.title}</span>
                      {co.status !== 'published' && <span className="pill pill-warn">Brouillon</span>}
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <button type="submit" className="btn btn-primary w-fit">Enregistrer les cours</button>
          </form>

          {/* Annonces */}
          <section className="card grid gap-4 lg:p-6" aria-labelledby="ann-t">
            <h2 id="ann-t" className="text-lg font-bold">Annonces</h2>
            <form action={addAnnouncementAction} className="grid gap-2">
              <input type="hidden" name="id" value={c.id} />
              <input className="input" name="title" required maxLength={200} placeholder="Titre de l'annonce" aria-label="Titre de l'annonce" />
              <textarea className="input" name="body" maxLength={5000} placeholder="Message pour les familles de la cohorte" aria-label="Message" />
              <label className="flex items-center gap-2 text-sm" htmlFor="pinned">
                <input id="pinned" type="checkbox" name="pinned" value="oui" className="h-5 w-5 accent-[#F5C518]" />Épingler en haut
              </label>
              <button type="submit" className="btn btn-primary w-fit"><Icon name="plus" />Publier l&apos;annonce</button>
            </form>
            {announcements.map((a) => (
              <article key={a.id} className="grid gap-1 rounded-xl bg-card-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold">{a.pinned ? '[Épinglé] ' : ''}{a.title}</h3>
                  <ConfirmSubmit action={deleteAnnouncementAction} fields={{ id: a.id }} label="Supprimer l'annonce" iconOnly confirmLabel="Supprimer" />
                </div>
                {a.body && <p className="whitespace-pre-line text-sm">{a.body}</p>}
                <p className="text-xs text-ink-2">{fmtDate(a.created_at)}</p>
              </article>
            ))}
          </section>
        </div>

        <aside className="grid gap-5 xl:sticky xl:top-24">
          <form action={updateCohortAction} className="card grid gap-3">
            <h2 className="text-lg font-bold">Réglages</h2>
            <input type="hidden" name="id" value={c.id} />
            <label className="field" htmlFor="number">Numéro
              <input className="input" id="number" name="number" type="number" min={1} required defaultValue={c.number} />
            </label>
            <label className="field" htmlFor="startDate">Date de début
              <input className="input" id="startDate" name="startDate" type="date" defaultValue={isoDate(c.start_date)} />
            </label>
            <label className="field" htmlFor="description">Description
              <textarea className="input" id="description" name="description" maxLength={2000} defaultValue={c.description} />
            </label>
            <button className="btn btn-primary" type="submit">Enregistrer</button>
          </form>
          <form action={duplicateCohortAction} className="card grid gap-3">
            <h2 className="text-lg font-bold">Dupliquer</h2>
            <p className="text-sm text-ink-2">Crée la cohorte suivante avec les mêmes cours, sans les familles ni les annonces.</p>
            <input type="hidden" name="id" value={c.id} />
            <label className="field" htmlFor="dupDate">Date de début de la nouvelle cohorte
              <input className="input" id="dupDate" name="startDate" type="date" />
            </label>
            <button className="btn btn-ghost" type="submit">Dupliquer la cohorte</button>
          </form>
          <div className="card grid gap-2">
            <h2 className="text-sm font-bold text-ink-2">Zone sensible</h2>
            <ConfirmSubmit action={deleteCohortAction} fields={{ id: c.id }} label="Supprimer la cohorte"
              warning="Les familles restent inscrites mais quittent la cohorte ; les annonces sont supprimées." />
          </div>
        </aside>
      </div>
    </div>
  );
}
