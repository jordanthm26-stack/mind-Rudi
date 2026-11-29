'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { sql } from '@/lib/db';
import { createSession, destroySession, getCurrentUser, hashPassword, verifyLogin } from '@/lib/auth';

export async function loginAction(formData: FormData) {
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  const userId = email && password ? await verifyLogin(email, password) : null;
  if (!userId) redirect('/connexion?erreur=identifiants');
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
  const back = user.role === 'admin' ? '/admin/compte' : '/compte';
  const current = String(formData.get('current') ?? '');
  const next = String(formData.get('password') ?? '');
  if (next.length < 10) redirect(`${back}?erreur=court`);
  if (next !== String(formData.get('confirm') ?? '')) redirect(`${back}?erreur=different`);
  if (!(await verifyLogin(user.email, current))) redirect(`${back}?erreur=actuel`);
  await sql`update users set password_hash = ${await hashPassword(next)} where id = ${user.id}`;
  redirect(`${back}?ok=motdepasse`);
}
