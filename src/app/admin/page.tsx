import type { Metadata } from 'next';
import Link from 'next/link';
import { ConfirmSubmit, TempPasswordForm } from '@/components/admin-client';
import { requireAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';
import { approveFamilyAction, createFamilyAction, deleteUserAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Utilisateurs' };

const fmt = (d: Date | null) =>
  d ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(d) : 'Jamais';

const messages: Record<string, [string, string]> = {
  soi: ['bad', 'Vous ne pouvez pas supprimer votre propre compte.'],
  dernier: ['bad', 'Il doit rester au moins un administrateur.'],
  supprime: ['ok', 'Le compte et ses données ont été supprimés définitivement.'],
};

type Row = {
  user_id: string; email: string; role: 'admin' | 'famille'; last_seen_at: Date | null; created_at: Date;
  family_id: string | null; family_name: string | null; child_first_name: string | null; status: 'pending' | 'active' | null;
  cohort_number: number | null; done: number;
};

/** Tableau de bord administrateur : tous les utilisateurs de la plateforme. */
export default async function UsersDashboard({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string; filtre?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const filtre = sp.filtre ?? 'tous';
  const rows = await sql<Row[]>`
    select u.id as user_id, u.email, u.role, u.last_seen_at, u.created_at,
           f.id as family_id, f.family_name, f.child_first_name, f.status,
           c.number as cohort_number,
           coalesce((select count(*)::int from lesson_progress p where p.family_id = f.id and p.status = 'completed'), 0) as done
    from users u
    left join families f on f.user_id = u.id
    left join cohort_members cm on cm.family_id = f.id
    left join cohorts c on c.id = cm.cohort_id
    order by (f.status = 'pending') desc nulls last, u.role, coalesce(f.family_name, u.email)`;
  const [tot] = await sql<{ n: number }[]>`
    select count(*)::int as n from lessons l join modules m on m.id = l.module_id and m.status = 'published'
    join courses co on co.id = m.course_id and co.status = 'published' where l.status = 'published'`;
  const total = tot?.n ?? 0;

  const families = rows.filter((r) => r.role === 'famille');
  const pending = families.filter((r) => r.status === 'pending');
  const inactive = families.filter((r) => r.status === 'active' && (!r.last_seen_at || Date.now() - r.last_seen_at.getTime() > 14 * 86_400_000));
  const shown = filtre === 'attente' ? pending : filtre === 'inactifs' ? inactive : filtre === 'admins' ? rows.filter((r) => r.role === 'admin') : rows;
  const msg = messages[sp.erreur ?? sp.ok ?? ''];

  const kpis: { label: string; value: number; hint: string; tone?: string; key: string }[] = [
    { key: 'tous', label: 'Utilisateurs', value: rows.length, hint: `${families.length} familles · ${rows.length - families.length} admin` },
    { key: 'attente', label: 'À valider', value: pending.length, hint: 'inscriptions en ligne', tone: pending.length ? 'text-glow' : '' },
    { key: 'inactifs', label: 'Inactives', value: inactive.length, hint: 'pas de connexion depuis 14 jours', tone: inactive.length ? 'text-warn' : '' },
    { key: 'admins', label: 'Administrateurs', value: rows.length - families.length, hint: 'accès complet' },
  ];

  return (
    <div className="grid gap-7">
      <div>
        <p className="eyebrow">Administration</p>
        <h1 className="h1 mt-1">Utilisateurs</h1>
        <p className="mt-1 text-ink-2">Tous les comptes de la plateforme. Vous seul pouvez valider, consulter et supprimer.</p>
      </div>
      {msg && <p className={`notice ${msg[0] === 'ok' ? 'notice-ok' : 'notice-bad'}`} role="status">{msg[1]}</p>}

      {/* Les indicateurs servent aussi de filtres */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.key} href={k.key === 'tous' ? '/admin' : `/admin?filtre=${k.key}`} aria-current={filtre === k.key ? 'true' : undefined}
            className={`card transition-colors hover:border-primary ${filtre === k.key ? 'border-primary' : ''}`}>
            <p className="text-sm text-ink-2">{k.label}</p>
            <p className={`font-[family-name:var(--font-display)] text-3xl font-extrabold tabular-nums ${k.tone ?? ''}`}>{k.value}</p>
            <p className="text-xs text-ink-2">{k.hint}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_360px] 2xl:items-start">
        <div className="overflow-x-auto rounded-[18px] border border-line bg-card">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.1em] text-ink-2">
              <tr>
                <th className="px-5 py-3 font-semibold">Compte</th><th className="px-5 py-3 font-semibold">Rôle</th>
                <th className="px-5 py-3 font-semibold">Cohorte</th><th className="px-5 py-3 font-semibold">Progression</th>
                <th className="px-5 py-3 font-semibold">Dernière connexion</th><th className="px-5 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && <tr><td colSpan={6} className="px-5 py-6 text-ink-2">Aucun compte dans cette liste.</td></tr>}
              {shown.map((r) => {
                const pct = total ? Math.round((r.done / total) * 100) : 0;
                return (
                  <tr key={r.user_id} className="border-t border-line align-middle hover:bg-primary/5">
                    <td className="px-5 py-3">
                      {r.family_id ? (
                        <Link href={`/admin/familles/${r.family_id}`} className="font-semibold hover:text-glow">Famille {r.family_name}</Link>
                      ) : <span className="font-semibold">{r.email}</span>}
                      <span className="block text-xs text-ink-2">{r.family_id ? `${r.email} · ${r.child_first_name}` : `créé le ${fmt(r.created_at)}`}</span>
                    </td>
                    <td className="px-5 py-3">
                      {r.role === 'admin' ? <span className="pill pill-info">Admin{r.user_id === me.id ? ' (vous)' : ''}</span>
                        : r.status === 'pending' ? <span className="pill pill-warn">À valider</span> : <span className="pill pill-ok">Famille</span>}
                    </td>
                    <td className="px-5 py-3">{r.cohort_number ? `Cohorte ${r.cohort_number}` : <span className="text-ink-2">—</span>}</td>
                    <td className="px-5 py-3">
                      {r.role === 'famille' ? (
                        <span className="flex items-center gap-2"><span className="bar inline-block w-20"><i style={{ width: `${pct}%` }} /></span><span className="tabular-nums">{pct} %</span></span>
                      ) : <span className="text-ink-2">—</span>}
                    </td>
                    <td className="px-5 py-3 text-ink-2">{fmt(r.last_seen_at)}</td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {r.status === 'pending' && r.family_id && (
                          <form action={approveFamilyAction}><input type="hidden" name="id" value={r.family_id} />
                            <button type="submit" className="btn btn-primary btn-sm">Valider</button></form>
                        )}
                        {r.family_id && <Link href={`/admin/familles/${r.family_id}`} className="btn btn-ghost btn-sm">Fiche</Link>}
                        {r.user_id !== me.id && (
                          <ConfirmSubmit action={deleteUserAction} fields={{ userId: r.user_id }} label="Supprimer" iconOnly
                            warning={r.role === 'admin' ? 'Retirer cet administrateur ?' : 'Compte, progression et notes supprimés définitivement.'} confirmLabel="Supprimer" />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <section className="card grid gap-3 2xl:sticky 2xl:top-24" aria-labelledby="new-f">
          <h2 id="new-f" className="text-lg font-bold">Créer un compte famille</h2>
          <p className="text-sm text-ink-2">Pour une famille qui ne s&apos;inscrit pas elle-même. Un mot de passe provisoire est généré ; le parent donne son consentement à la première connexion.</p>
          <TempPasswordForm action={createFamilyAction} submitLabel="Créer le compte famille">
            <label className="field" htmlFor="familyName">Nom de la famille
              <input className="input" id="familyName" name="familyName" required maxLength={100} />
            </label>
            <label className="field" htmlFor="email">Email du parent
              <input className="input" id="email" name="email" type="email" required />
            </label>
            <label className="field" htmlFor="childFirstName">Prénom du jeune
              <input className="input" id="childFirstName" name="childFirstName" required maxLength={60} />
            </label>
          </TempPasswordForm>
        </section>
      </div>
    </div>
  );
}
