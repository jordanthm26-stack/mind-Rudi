import type { Metadata } from 'next';
import { TempPasswordForm, ConfirmSubmit } from '@/components/admin-client';
import { requireAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';
import { createAdminAction, removeAdminAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Administrateurs' };

const errors: Record<string, string> = {
  soi: 'Vous ne pouvez pas retirer votre propre accès administrateur.',
  dernier: 'Il doit rester au moins un administrateur.',
};

export default async function AdminsPage({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const me = await requireAdmin();
  const { erreur } = await searchParams;
  const admins = await sql<{ id: string; email: string; last_seen_at: Date | null }[]>`
    select id, email, last_seen_at from users where role = 'admin' order by created_at`;

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
      <div className="grid gap-4">
        <div>
          <p className="eyebrow">Équipe</p>
          <h1 className="h1 mt-1">Administrateurs</h1>
          <p className="mt-1 max-w-[70ch] text-ink-2">Les administrateurs gèrent les cours, les familles et les autres administrateurs. Seuls ces comptes peuvent modifier les contenus.</p>
        </div>
        {erreur && errors[erreur] && <p className="notice notice-bad" role="alert">{errors[erreur]}</p>}
        <ul className="grid gap-2">
          {admins.map((a) => (
            <li key={a.id} className="card flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{a.email}{a.id === me.id && <span className="pill pill-info ml-2">Vous</span>}</p>
                <p className="text-sm text-ink-2">Dernière connexion : {a.last_seen_at ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(a.last_seen_at) : 'jamais'}</p>
              </div>
              {a.id !== me.id && (
                <ConfirmSubmit action={removeAdminAction} fields={{ userId: a.id }} label="Retirer" confirmLabel="Retirer l'accès admin" warning="Le compte sera supprimé." />
              )}
            </li>
          ))}
        </ul>
      </div>
      <section className="card grid gap-3 xl:sticky xl:top-24" aria-labelledby="new-a">
        <h2 id="new-a" className="text-lg font-bold">Nommer un administrateur</h2>
        <p className="text-sm text-ink-2">Un mot de passe provisoire est généré ; la personne le change à sa première connexion.</p>
        <TempPasswordForm action={createAdminAction} submitLabel="Ajouter l'administrateur">
          <label className="field" htmlFor="a-email">Email
            <input className="input" id="a-email" name="email" type="email" required />
          </label>
        </TempPasswordForm>
      </section>
    </div>
  );
}
