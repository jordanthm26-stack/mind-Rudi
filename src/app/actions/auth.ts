'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { sql } from '@/lib/db';
import {
  createSession, destroyAllSessions, destroySession, getCurrentUser, hashPassword, loginBlocked, recordLoginFailure, verifyLogin,
} from '@/lib/auth';

export async function loginAction(formData: FormData) {
  const email = String(formData.get('email') ?? '').slice(0, 320);
  const password = String(formData.get('password') ?? '').slice(0, 200);
  if (email && (await loginBlocked(email))) redirect('/connexion?erreur=bloque');
  const userId = email && password ? await verifyLogin(email, password) : null;
  if (!userId) {
    if (email) await recordLoginFailure(email);
    redirect('/connexion?erreur=identifiants');
  }
  await createSession(userId);
  redirect('/');
}

export async function logoutAction() {
  await destroySession();
  redirect('/connexion');
}

const welcomeSchema = z.object({
  password: z.string().min(10, 'Le mot de passe doit faire au moins 10 caractères.').max(200),
  confirm: z.string(),
  consent: z.string().optional(),
});

/** Première connexion : mot de passe personnel (+ consentement parental pour une famille). */
export async function welcomeAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect('/connexion');
  const parsed = welcomeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect('/bienvenue?erreur=court');
  if (parsed.data.password !== parsed.data.confirm) redirect('/bienvenue?erreur=different');
  if (user.family && !user.family.consentGivenAt && parsed.data.consent !== 'oui') redirect('/bienvenue?erreur=consentement');

  const hash = await hashPassword(parsed.data.password);
  await sql`update users set password_hash = ${hash}, must_change_password = false where id = ${user.id}`;
  if (user.family && !user.family.consentGivenAt) {
    await sql`update families set consent_given_at = now(), consent_version = ${process.env.CONSENT_VERSION ?? '2026-11'}
              where id = ${user.family.id}`;
  }
  redirect(user.role === 'admin' ? '/admin' : '/');
}

/** Changement de mot de passe depuis « Compte » (mot de passe actuel requis). */
export async function changePasswordAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect('/connexion');
  const back = '/compte';
  const current = String(formData.get('current') ?? '');
  const next = String(formData.get('password') ?? '');
  if (next.length < 10) redirect(`${back}?erreur=court`);
  if (next !== String(formData.get('confirm') ?? '')) redirect(`${back}?erreur=different`);
  if (!(await verifyLogin(user.email, current))) redirect(`${back}?erreur=actuel`);
  await sql`update users set password_hash = ${await hashPassword(next)} where id = ${user.id}`;
  // Sécurité : tous les appareils sont déconnectés, puis celui-ci est reconnecté.
  await destroyAllSessions(user.id);
  await createSession(user.id);
  redirect(`${back}?ok=motdepasse`);
}

const signupSchema = z.object({
  familyName: z.string().trim().min(1, 'Indiquez le nom de la famille.').max(100),
  childFirstName: z.string().trim().min(1, 'Indiquez le prénom du jeune.').max(60),
  email: z.string().trim().toLowerCase().email('Adresse email invalide.'),
  password: z.string().min(10, 'Le mot de passe doit faire au moins 10 caractères.').max(200),
  confirm: z.string(),
});

export type SignupState = { error?: string };

const adminSchema = z.object({
  password: z.string().min(10, 'Le mot de passe doit faire au moins 10 caractères.').max(200),
  confirm: z.string(),
});

/**
 * Création de compte : un seul formulaire, ouvert à tous.
 * - Avec l'email ADMIN_EMAIL (variable Railway) : compte ADMINISTRATEUR (les champs famille sont ignorés).
 * - Avec tout autre email : compte FAMILLE, en attente de validation par l'administrateur.
 */
export async function signupAction(_prev: SignupState, formData: FormData): Promise<SignupState> {
  // Champ piège invisible : rempli uniquement par les robots.
  if (String(formData.get('website') ?? '') !== '') return { error: 'Inscription impossible.' };
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();

  // Compte administrateur : uniquement avec l'email configuré sur Railway (ADMIN_EMAIL).
  if (adminEmail && email === adminEmail) {
    const parsed = adminSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Formulaire invalide.' };
    if (parsed.data.password !== parsed.data.confirm) return { error: 'Les deux mots de passe ne sont pas identiques.' };
    const hash = await hashPassword(parsed.data.password);
    const [exists] = await sql<{ id: string; bootstrap: boolean; role: string }[]>`
      select id, bootstrap, role from users where email = ${adminEmail}`;
    if (exists && !(exists.role === 'admin' && exists.bootstrap)) {
      return { error: 'Le compte administrateur existe déjà. Connectez-vous.' };
    }
    // Si un compte provisoire jamais utilisé porte déjà cet email, l'administrateur en prend possession.
    const [u] = exists
      ? await sql<{ id: string }[]>`update users set password_hash = ${hash}, bootstrap = false, must_change_password = false
                                     where id = ${exists.id} returning id`
      : await sql<{ id: string }[]>`insert into users (email, password_hash, role, must_change_password)
                                     values (${adminEmail}, ${hash}, 'admin', false) returning id`;
    // L'ancien compte administrateur provisoire n'a plus de raison d'exister.
    await sql`delete from users where role = 'admin' and bootstrap = true and id <> ${u!.id}`;
    await sql`insert into audit_log (actor_id, action, target) values (${u!.id}, 'admin.signup', ${adminEmail})`;
    await createSession(u!.id);
    redirect('/admin');
  }

  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Formulaire invalide.' };
  const d = parsed.data;
  if (d.password !== d.confirm) return { error: 'Les deux mots de passe ne sont pas identiques.' };
  if (formData.get('consent') !== 'oui') return { error: 'Le consentement parental est obligatoire pour créer le compte.' };
  if (formData.get('terms') !== 'oui') return { error: 'Acceptez les conditions et la politique de confidentialité.' };

  const [exists] = await sql`select 1 from users where email = ${d.email}`;
  if (exists) return { error: 'Un compte existe déjà avec cet email. Connectez-vous, ou écrivez à contact@institutmind.com.' };

  // Garde-fou contre les inscriptions automatisées : 30 inscriptions en ligne par heure au maximum.
  const [recent] = await sql<{ n: number }[]>`
    select count(*)::int as n from families where self_registered and created_at > now() - interval '1 hour'`;
  if ((recent?.n ?? 0) >= 30) return { error: 'Trop d’inscriptions en ce moment. Réessayez dans une heure.' };

  const hash = await hashPassword(d.password);
  const userId = await sql.begin(async (tx) => {
    const [u] = await tx<{ id: string }[]>`
      insert into users (email, password_hash, role, must_change_password) values (${d.email}, ${hash}, 'famille', false) returning id`;
    await tx`insert into families (user_id, family_name, child_first_name, consent_given_at, consent_version, status, self_registered, approved_at)
             values (${u!.id}, ${d.familyName}, ${d.childFirstName}, now(), ${process.env.CONSENT_VERSION ?? '2026-11'}, 'pending', true, null)`;
    await tx`insert into audit_log (actor_id, action, target) values (${u!.id}, 'family.signup', ${d.email})`;
    return u!.id;
  }).catch(() => null);
  if (!userId) return { error: 'Un compte existe déjà avec cet email. Connectez-vous.' };
  await createSession(userId);
  redirect('/en-attente');
}
