import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import bcrypt from 'bcryptjs';
import { sql } from './db';

/*
 * Authentification : email + mot de passe, sessions stockées en base.
 * - Le cookie contient un jeton aléatoire ; la base n'en garde que l'empreinte SHA-256.
 * - Aucune limite d'appareils : chaque connexion crée une session indépendante.
 * - Toutes les vérifications de rôle passent par requireAdmin / requireFamily, côté serveur.
 */

export const SESSION_COOKIE = 'mind_session';
const SESSION_DAYS = 60;

export type Role = 'admin' | 'famille';
export type CurrentUser = {
  id: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  family: { id: string; familyName: string; childFirstName: string; consentGivenAt: Date | null; status: 'pending' | 'active' } | null;
};

// Empreinte d'un mot de passe jetable, utilisée quand l'email n'existe pas (temps de réponse identique).
const DUMMY_HASH = '$2b$12$q9WtY/xDnlpnQKApZQkc/.Ie3tbAfbhyIk1jNUxGJSZ/66bQzvU6C';

const hashToken =(token: string) => createHash('sha256').update(token).digest('hex');

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyLogin(email: string, password: string) {
  const [user] = await sql<{ id: string; password_hash: string }[]>`
    select id, password_hash from users where email = ${email.trim().toLowerCase()}`;
  // Comparaison faite même si l'email est inconnu, pour ne pas révéler les comptes existants.
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  return ok && user ? user.id : null;
}

const MAX_FAILURES = 8;        // échecs autorisés…
const FAILURE_WINDOW_MIN = 15; // …par quart d'heure et par email

/** Trop d'échecs récents pour cet email : la connexion est suspendue quelques minutes. */
export async function loginBlocked(email: string) {
  const [r] = await sql<{ n: number }[]>`
    select count(*)::int as n from login_failures
    where email = ${email.trim().toLowerCase()} and at > now() - make_interval(mins => ${FAILURE_WINDOW_MIN})`;
  return (r?.n ?? 0) >= MAX_FAILURES;
}

export async function recordLoginFailure(email: string) {
  await sql`insert into login_failures (email) values (${email.trim().toLowerCase().slice(0, 320)})`;
}

/** Déconnecte tous les appareils d'un compte (après un changement de mot de passe). */
export async function destroyAllSessions(userId: string) {
  await sql`delete from sessions where user_id = ${userId}`;
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${hashToken(token)}, ${userId}, ${expires})`;
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await sql`delete from sessions where token_hash = ${hashToken(token)}`;
  jar.delete(SESSION_COOKIE);
}

/** Utilisateur connecté, ou null. Mis en cache le temps d'une requête. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [row] = await sql<
    {
      id: string; email: string; role: Role; must_change_password: boolean; last_seen_at: Date | null;
      family_id: string | null; family_name: string | null; child_first_name: string | null; consent_given_at: Date | null; family_status: 'pending' | 'active' | null;
    }[]
  >`
    select u.id, u.email, u.role, u.must_change_password, u.last_seen_at,
           f.id as family_id, f.family_name, f.child_first_name, f.consent_given_at, f.status as family_status
    from sessions s
    join users u on u.id = s.user_id
    left join families f on f.user_id = u.id
    where s.token_hash = ${hashToken(token)} and s.expires_at > now()`;
  if (!row) return null;

  // « Dernière connexion » mise à jour au plus une fois par heure.
  if (!row.last_seen_at || Date.now() - row.last_seen_at.getTime() > 3_600_000) {
    await sql`update users set last_seen_at = now() where id = ${row.id}`;
  }

  return {
    id: row.id,
    email: row.email,
    role: row.role,
    mustChangePassword: row.must_change_password,
    family: row.family_id
      ? { id: row.family_id, familyName: row.family_name ?? '', childFirstName: row.child_first_name ?? '', consentGivenAt: row.consent_given_at, status: row.family_status ?? 'active' }
      : null,
  };
});

/** Pages et actions réservées aux administrateurs. */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect('/connexion');
  if (user.role !== 'admin') redirect('/');
  if (user.mustChangePassword) redirect('/bienvenue');
  return user;
}

/**
 * Qui consulte les pages de la plateforme (Accueil, Cours, Leçon...).
 * - Famille active : lecture seule, avec sa progression.
 * - Administrateur : même interface, sans progression, avec les boutons de modification.
 */
export type Viewer = {
  user: CurrentUser;
  isAdmin: boolean;
  familyId: string | null;
  displayName: string;
  subtitle: string;
};

export async function requireViewer(): Promise<Viewer> {
  const user = await getCurrentUser();
  if (!user) redirect('/connexion');
  if (user.mustChangePassword) redirect('/bienvenue');
  if (user.role === 'admin') {
    return { user, isAdmin: true, familyId: null, displayName: 'Formateur', subtitle: 'Administrateur' };
  }
  if (!user.family) redirect('/connexion');
  if (!user.family.consentGivenAt) redirect('/bienvenue');
  if (user.family.status === 'pending') redirect('/en-attente');
  return {
    user, isAdmin: false, familyId: user.family.id,
    displayName: `famille ${user.family.familyName}`, subtitle: `Parcours de ${user.family.childFirstName}`,
  };
}

export function generateTempPassword() {
  // 12 caractères lisibles (pas de 0/O, 1/l) pour être dicté ou recopié sans erreur.
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(12);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
