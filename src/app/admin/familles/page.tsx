import type { Metadata } from 'next';
import Link from 'next/link';
import { TempPasswordForm } from '@/components/admin-client';
import { requireAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';
import { approveFamilyAction, createFamilyAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Familles' };

const fmt = (d: Date | null) => (d ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Paris' }).format(d) : 'Jamais');

export default async function FamiliesPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await requireAdmin();
  const { ok } = await searchParams;
  const [counts] = await sql<{ total: number }[]>`select count(*)::int as total from lessons l
    join modules m on m.id = l.module_id and m.status = 'published' join courses c on c.id = m.course_id and c.status = 'published'
    where l.status = 'published'`;
  const total = counts?.total ?? 0;
  const families = await sql<{ id: string; family_name: string; child_first_name: string; email: string; last_seen_at: Date | null; consent_given_at: Date | null; done: number; status: 'pending' | 'active' }[]>`
    select f.id, f.family_name, f.child_first_name, u.email, u.last_seen_at, f.consent_given_at, f.status,
      (select count(*)::int from lesson_progress p where p.family_id = f.id and p.status = 'completed') as done
    from families f join users u on u.id = f.user_id order by (f.status = 'pending') desc, f.family_name`;

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
      <div className="grid gap-4">
        <div>
          <p className="eyebrow">Accompagnement</p>
          <h1 className="h1 mt-1">Familles</h1>
          <p className="mt-1 text-ink-2">{families.length} compte{families.length > 1 ? 's' : ''} famille.</p>
        </div>
        {families.some((f) => f.status === 'pending') && (
          <p className="notice notice-info">Des familles se sont inscrites en ligne : validez-les pour leur ouvrir l&apos;accès aux cours.</p>
        )}
        {ok === 'supprimee' && <p className="notice notice-ok" role="status">Les données de la famille ont été supprimées définitivement.</p>}
        {families.length === 0 ? (
          <div className="card text-ink-2">Aucune famille. Créez le premier compte avec le formulaire.</div>
        ) : (
          <div className="overflow-x-auto rounded-[18px] border border-line bg-card">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.1em] text-ink-2">
                <tr>
                  <th className="px-5 py-3 font-semibold">Famille</th><th className="px-5 py-3 font-semibold">Jeune</th>
                  <th className="px-5 py-3 font-semibold">Progression</th><th className="px-5 py-3 font-semibold">Dernière connexion</th>
                  <th className="px-5 py-3 font-semibold">Statut</th>
                </tr>
              </thead>
              <tbody>
                {families.map((f) => {
                  const pct = total ? Math.round((f.done / total) * 100) : 0;
                  return (
                    <tr key={f.id} className="border-t border-line hover:bg-primary/5">
                      <td className="px-5 py-3">
                        <Link href={`/admin/familles/${f.id}`} className="font-semibold hover:text-glow">{f.family_name}</Link>
                        <span className="block text-xs text-ink-2">{f.email}</span>
                      </td>
                      <td className="px-5 py-3">{f.child_first_name}</td>
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-2"><span className="bar inline-block w-24"><i style={{ width: `${pct}%` }} /></span><span className="tabular-nums">{pct} %</span></span>
                      </td>
                      <td className="px-5 py-3 text-ink-2">{fmt(f.last_seen_at)}</td>
                      <td className="px-5 py-3">
                        {f.status === 'pending' ? (
                          <form action={approveFamilyAction} className="flex items-center gap-2">
                            <input type="hidden" name="id" value={f.id} />
                            <span className="pill pill-warn">À valider</span>
                            <button type="submit" className="btn btn-primary btn-sm">Valider</button>
                          </form>
                        ) : f.consent_given_at ? <span className="pill pill-ok">Actif</span> : <span className="pill pill-warn">En attente de 1re connexion</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <section className="card grid gap-3 xl:sticky xl:top-8" aria-labelledby="new-f">
        <h2 id="new-f" className="text-lg font-bold">Nouvelle famille</h2>
        <p className="text-sm text-ink-2">Un mot de passe provisoire est généré. À la première connexion, le parent choisit son mot de passe et donne son consentement.</p>
        <TempPasswordForm action={createFamilyAction} submitLabel="Créer le compte famille">
          <label className="field" htmlFor="familyName">Nom de la famille
            <input className="input" id="familyName" name="familyName" required maxLength={100} placeholder="Ex. : Martin" />
          </label>
          <label className="field" htmlFor="email">Email du parent titulaire
            <input className="input" id="email" name="email" type="email" required />
          </label>
          <label className="field" htmlFor="childFirstName">Prénom du jeune
            <input className="input" id="childFirstName" name="childFirstName" required maxLength={60} />
          </label>
        </TempPasswordForm>
      </section>
    </div>
  );
}
