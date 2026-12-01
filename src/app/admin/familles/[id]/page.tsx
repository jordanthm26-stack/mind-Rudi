import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icons';
import { ProgressRing } from '@/components/brand';
import { ConfirmSubmit, TempPasswordForm } from '@/components/admin-client';
import { requireAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';
import { flatLessons, getVisibleCourses, isUuid } from '@/lib/content';
import { approveFamilyAction, addNoteAction, deleteFamilyAction, deleteNoteAction, resetPasswordAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Fiche famille' };

const fmt = (d: Date | null, time = true) =>
  d ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', ...(time ? { timeStyle: 'short' } : {}), timeZone: 'Europe/Paris' }).format(d) : 'Jamais';

export default async function FamilyCard({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [f] = await sql<{ id: string; user_id: string; family_name: string; child_first_name: string; email: string;
    last_seen_at: Date | null; consent_given_at: Date | null; consent_version: string | null; created_at: Date; status: 'pending' | 'active'; self_registered: boolean }[]>`
    select f.id, f.user_id, f.family_name, f.child_first_name, u.email, u.last_seen_at, f.consent_given_at, f.consent_version, f.created_at, f.status, f.self_registered
    from families f join users u on u.id = f.user_id where f.id = ${id}`;
  if (!f) notFound();
  const courses = await getVisibleCourses({ familyId: f.id, isAdmin: false });
  const lessons = flatLessons(courses);
  const done = lessons.filter((l) => l.progress === 'completed').length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const notes = await sql<{ id: string; body: string; created_at: Date; author: string | null }[]>`
    select n.id, n.body, n.created_at, u.email as author from admin_notes n left join users u on u.id = n.author_id
    where n.family_id = ${f.id} order by n.created_at desc`;

  return (
    <div className="grid gap-6">
      <Link href="/admin" className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-ink-2 hover:text-glow"><Icon name="left" size={18} />Tous les utilisateurs</Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Fiche famille</p>
          <h1 className="h1 mt-1">Famille {f.family_name}</h1>
          <p className="mt-1 text-ink-2">{f.email}{f.self_registered ? ' · inscrite en ligne' : ''}</p>
        </div>
        {f.status === 'pending' && (
          <form action={approveFamilyAction} className="flex flex-wrap items-center gap-3 rounded-2xl border border-warn/40 bg-warn/10 p-3">
            <input type="hidden" name="id" value={f.id} />
            <span className="text-sm">Inscription en attente : la famille n&apos;a pas encore accès aux cours.</span>
            <button type="submit" className="btn btn-primary btn-sm">Valider l&apos;inscription</button>
          </form>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card"><p className="text-sm text-ink-2">Jeune</p><p className="text-xl font-bold">{f.child_first_name}</p></div>
        <div className="card"><p className="text-sm text-ink-2">Dernière connexion</p><p className="font-semibold">{fmt(f.last_seen_at)}</p></div>
        <div className="card"><p className="text-sm text-ink-2">Consentement parental</p><p className="font-semibold">{f.consent_given_at ? `${fmt(f.consent_given_at, false)} (v. ${f.consent_version})` : 'Pas encore donné'}</p></div>
        <div className="card"><p className="text-sm text-ink-2">Compte créé le</p><p className="font-semibold">{fmt(f.created_at, false)}</p></div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start">
        <section className="card grid gap-5 lg:p-6" aria-labelledby="prog-t">
          <div className="flex items-center gap-5">
            <ProgressRing value={pct} size={100} />
            <div>
              <h2 id="prog-t" className="eyebrow">Progression</h2>
              <p className="mt-1 text-ink-2">{done} leçon{done > 1 ? 's' : ''} terminée{done > 1 ? 's' : ''} sur {lessons.length} publiées</p>
            </div>
          </div>
          {courses.map((c) => (
            <div key={c.id} className="grid gap-3">
              <h3 className="font-bold">{c.title}</h3>
              <div className="grid gap-3 lg:grid-cols-2">
                {c.modules.map((m) => (
                  <div key={m.id} className="rounded-xl bg-card-2 p-3">
                    <p className="mb-2 text-sm font-semibold">{m.title}</p>
                    <ul className="grid gap-1 text-sm">
                      {m.lessons.map((l) => (
                        <li key={l.id} className="flex items-center justify-between gap-2">
                          <span className="truncate">{l.title}</span>
                          {l.progress === 'completed' ? <span className="pill pill-ok">Terminée</span> : l.progress === 'started' ? <span className="pill pill-info">En cours</span> : <span className="text-xs text-ink-2">Non vue</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        <div className="grid gap-5 xl:sticky xl:top-24">
          <section className="card grid gap-3 border-warn/40" aria-labelledby="notes-t">
            <h2 id="notes-t" className="flex items-center gap-2 text-sm font-semibold text-warn"><Icon name="lock" size={16} />Notes privées · jamais visibles par la famille</h2>
            <form action={addNoteAction} className="grid gap-2">
              <input type="hidden" name="familyId" value={f.id} />
              <label className="sr-only" htmlFor="note">Nouvelle note</label>
              <textarea className="input" id="note" name="body" required maxLength={5000} placeholder="Ex. : en difficulté sur la gestion des erreurs, à relancer après le live." />
              <button className="btn btn-primary btn-sm w-fit" type="submit">Ajouter la note</button>
            </form>
            {notes.length === 0 ? <p className="text-sm text-ink-2">Aucune note.</p> : (
              <ul className="grid gap-2">
                {notes.map((n) => (
                  <li key={n.id} className="grid gap-1 rounded-xl bg-card-2 p-3 text-sm">
                    <p className="whitespace-pre-line">{n.body}</p>
                    <div className="flex items-center justify-between gap-2 text-xs text-ink-2">
                      <span>{fmt(n.created_at)}{n.author ? ` · ${n.author}` : ''}</span>
                      <ConfirmSubmit action={deleteNoteAction} fields={{ id: n.id }} label="Supprimer la note" iconOnly confirmLabel="Supprimer" />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card grid gap-3" aria-labelledby="acc-t">
            <h2 id="acc-t" className="text-lg font-bold">Accès</h2>
            <p className="text-sm text-ink-2">Mot de passe oublié : générez un mot de passe provisoire. Tous les appareils de la famille seront déconnectés.</p>
            <TempPasswordForm action={resetPasswordAction} hidden={{ userId: f.user_id }} submitLabel="Réinitialiser le mot de passe" />
          </section>

          <section className="card grid gap-2" aria-labelledby="rgpd-t">
            <h2 id="rgpd-t" className="text-sm font-bold text-ink-2">Données personnelles (RGPD)</h2>
            <p className="text-sm text-ink-2">Sur demande du parent : suppression définitive du compte, du prénom, de la progression et des notes.</p>
            <ConfirmSubmit action={deleteFamilyAction} fields={{ id: f.id }} label="Supprimer la famille et ses données"
              warning="Action définitive." confirmLabel="Supprimer définitivement" />
          </section>
        </div>
      </div>
    </div>
  );
}
