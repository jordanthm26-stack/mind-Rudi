'use server';

/*
 * Actions d'administration. Chaque action commence par requireAdmin() :
 * un compte famille ne peut jamais les exécuter, même en appelant le serveur directement.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { audit, sql } from '@/lib/db';
import { generateTempPassword, hashPassword, requireAdmin } from '@/lib/auth';
import { isUuid } from '@/lib/content';
import { emptyStorageTrash } from '@/lib/storage';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const id = (fd: FormData, k = 'id') => {
  const v = str(fd, k);
  if (!isUuid(v)) throw new Error('Identifiant invalide');
  return v;
};
const title = (fd: FormData, k = 'title') => str(fd, k).slice(0, 200);
const done = (path: string) => revalidatePath(path, 'layout');

/* ---------- Cours ---------- */

export async function createCourseAction(fd: FormData) {
  await requireAdmin();
  const t = title(fd);
  if (!t) redirect('/admin/cours?erreur=titre');
  const [c] = await sql<{ id: string }[]>`
    insert into courses (title, position) values (${t}, (select coalesce(max(position), -1) + 1 from courses)) returning id`;
  redirect(`/admin/cours/${c!.id}`);
}

export async function updateCourseAction(fd: FormData) {
  await requireAdmin();
  const courseId = id(fd);
  const t = title(fd);
  if (!t) return;
  const status = str(fd, 'status') === 'published' ? 'published' : 'draft';
  await sql`update courses set title = ${t}, description = ${str(fd, 'description').slice(0, 2000)}, status = ${status} where id = ${courseId}`;
  done('/admin');
}

export async function deleteCourseAction(fd: FormData) {
  const admin = await requireAdmin();
  const courseId = id(fd);
  await sql`delete from courses where id = ${courseId}`;
  await audit(admin.id, 'course.delete', courseId);
  await emptyStorageTrash();
  done('/');
  redirect('/admin/cours');
}

/* ---------- Modules ---------- */

export async function createModuleAction(fd: FormData) {
  await requireAdmin();
  const courseId = id(fd, 'courseId');
  const t = title(fd);
  if (!t) return;
  await sql`insert into modules (course_id, title, position)
            values (${courseId}, ${t}, (select coalesce(max(position), -1) + 1 from modules where course_id = ${courseId}))`;
  done('/admin');
}

export async function renameModuleAction(fd: FormData) {
  await requireAdmin();
  const t = title(fd);
  if (!t) return;
  await sql`update modules set title = ${t} where id = ${id(fd)}`;
  done('/admin');
}

export async function toggleModuleAction(fd: FormData) {
  await requireAdmin();
  await sql`update modules set status = case when status = 'published' then 'draft'::content_status else 'published'::content_status end where id = ${id(fd)}`;
  done('/');
}

export async function moveModuleAction(fd: FormData) {
  await requireAdmin();
  const moduleId = id(fd);
  const [m] = await sql<{ course_id: string }[]>`select course_id from modules where id = ${moduleId}`;
  if (!m) return;
  await moveWithin('modules', 'course_id', m.course_id, moduleId, str(fd, 'dir') === 'up' ? -1 : 1);
  done('/');
}

export async function deleteModuleAction(fd: FormData) {
  const admin = await requireAdmin();
  const moduleId = id(fd);
  await sql`delete from modules where id = ${moduleId}`;
  await audit(admin.id, 'module.delete', moduleId);
  await emptyStorageTrash();
  done('/');
}

/* ---------- Leçons ---------- */

export async function createLessonAction(fd: FormData) {
  await requireAdmin();
  const moduleId = id(fd, 'moduleId');
  const t = title(fd);
  if (!t) return;
  const [l] = await sql<{ id: string }[]>`
    insert into lessons (module_id, title, position)
    values (${moduleId}, ${t}, (select coalesce(max(position), -1) + 1 from lessons where module_id = ${moduleId})) returning id`;
  redirect(`/admin/lecons/${l!.id}`);
}

const lessonSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000),
  duration: z.string().regex(/^\d{0,3}$/),
  status: z.enum(['draft', 'published']),
});

export async function updateLessonAction(fd: FormData) {
  await requireAdmin();
  const lessonId = id(fd);
  const parsed = lessonSchema.safeParse({
    title: str(fd, 'title'), description: str(fd, 'description'), duration: str(fd, 'duration'), status: str(fd, 'status'),
  });
  if (!parsed.success) redirect(`/admin/lecons/${lessonId}?erreur=champs`);
  const d = parsed.data;
  await sql`update lessons set title = ${d.title}, description = ${d.description},
            duration_min = ${d.duration ? Number(d.duration) : null}, status = ${d.status} where id = ${lessonId}`;
  done('/');
  redirect(`/admin/lecons/${lessonId}?ok=1`);
}

export async function toggleLessonAction(fd: FormData) {
  await requireAdmin();
  await sql`update lessons set status = case when status = 'published' then 'draft'::content_status else 'published'::content_status end where id = ${id(fd)}`;
  done('/');
}

export async function moveLessonAction(fd: FormData) {
  await requireAdmin();
  const lessonId = id(fd);
  const [l] = await sql<{ module_id: string }[]>`select module_id from lessons where id = ${lessonId}`;
  if (!l) return;
  await moveWithin('lessons', 'module_id', l.module_id, lessonId, str(fd, 'dir') === 'up' ? -1 : 1);
  done('/');
}

export async function deleteLessonAction(fd: FormData) {
  const admin = await requireAdmin();
  const lessonId = id(fd);
  const [l] = await sql<{ course_id: string }[]>`
    select m.course_id from lessons l join modules m on m.id = l.module_id where l.id = ${lessonId}`;
  await sql`delete from lessons where id = ${lessonId}`;
  await audit(admin.id, 'lesson.delete', lessonId);
  await emptyStorageTrash();
  done('/');
  if (str(fd, 'back') === 'course' && l) redirect(`/admin/cours/${l.course_id}`);
}

export async function removeVideoAction(fd: FormData) {
  await requireAdmin();
  const lessonId = id(fd);
  await sql`insert into storage_trash (file_key) select video_key from lessons where id = ${lessonId} and video_key is not null on conflict do nothing`;
  await sql`update lessons set video_key = null, video_name = null where id = ${lessonId}`;
  await emptyStorageTrash();
  done('/');
}

export async function deleteFileAction(fd: FormData) {
  await requireAdmin();
  await sql`delete from lesson_files where id = ${id(fd)}`;
  await emptyStorageTrash();
  done('/');
}

/** Déplace un élément d'un cran (haut/bas) en renumérotant proprement ses voisins. */
async function moveWithin(table: 'modules' | 'lessons', parentCol: 'course_id' | 'module_id', parentId: string, itemId: string, delta: number) {
  await sql.begin(async (tx) => {
    const rows = await tx<{ id: string }[]>`
      select id from ${tx(table)} where ${tx(parentCol)} = ${parentId} order by position, created_at for update`;
    const ids = rows.map((r) => r.id);
    const i = ids.indexOf(itemId);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    for (const [pos, rowId] of ids.entries()) {
      await tx`update ${tx(table)} set position = ${pos} where id = ${rowId}`;
    }
  });
}

/* ---------- Familles ---------- */

export type TempPasswordState = { ok: boolean; message: string; email?: string; password?: string };

const familySchema = z.object({
  familyName: z.string().trim().min(1, 'Nom de famille requis').max(100),
  childFirstName: z.string().trim().min(1, 'Prénom du jeune requis').max(60),
  email: z.string().trim().toLowerCase().email('Email invalide'),
});

export async function createFamilyAction(_prev: TempPasswordState, fd: FormData): Promise<TempPasswordState> {
  const admin = await requireAdmin();
  const parsed = familySchema.safeParse({ familyName: str(fd, 'familyName'), childFirstName: str(fd, 'childFirstName'), email: str(fd, 'email') });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Formulaire invalide' };
  const { familyName, childFirstName, email } = parsed.data;
  const [exists] = await sql`select 1 from users where email = ${email}`;
  if (exists) return { ok: false, message: 'Un compte existe déjà avec cet email.' };

  const password = generateTempPassword();
  const hash = await hashPassword(password);
  await sql.begin(async (tx) => {
    const [u] = await tx<{ id: string }[]>`
      insert into users (email, password_hash, role, must_change_password) values (${email}, ${hash}, 'famille', true) returning id`;
    await tx`insert into families (user_id, family_name, child_first_name) values (${u!.id}, ${familyName}, ${childFirstName})`;
  });
  await audit(admin.id, 'family.create', email);
  done('/admin');
  return { ok: true, message: `Compte de la famille ${familyName} créé.`, email, password };
}

export async function resetPasswordAction(_prev: TempPasswordState, fd: FormData): Promise<TempPasswordState> {
  const admin = await requireAdmin();
  const userId = id(fd, 'userId');
  const password = generateTempPassword();
  const [u] = await sql<{ email: string }[]>`
    update users set password_hash = ${await hashPassword(password)}, must_change_password = true where id = ${userId} returning email`;
  if (!u) return { ok: false, message: 'Compte introuvable.' };
  await sql`delete from sessions where user_id = ${userId}`;
  await audit(admin.id, 'password.reset', u.email);
  return { ok: true, message: 'Nouveau mot de passe provisoire créé. Les appareils connectés ont été déconnectés.', email: u.email, password };
}

export async function addNoteAction(fd: FormData) {
  const admin = await requireAdmin();
  const familyId = id(fd, 'familyId');
  const body = str(fd, 'body').slice(0, 5000);
  if (!body) return;
  await sql`insert into admin_notes (family_id, author_id, body) values (${familyId}, ${admin.id}, ${body})`;
  done(`/admin/familles/${familyId}`);
}

export async function deleteNoteAction(fd: FormData) {
  await requireAdmin();
  const [n] = await sql<{ family_id: string }[]>`delete from admin_notes where id = ${id(fd)} returning family_id`;
  if (n) done(`/admin/familles/${n.family_id}`);
}

/** Suppression RGPD : compte, famille, progression et notes sont effacés définitivement. */
export async function deleteFamilyAction(fd: FormData) {
  const admin = await requireAdmin();
  const familyId = id(fd);
  const [f] = await sql<{ user_id: string; email: string }[]>`
    select f.user_id, u.email from families f join users u on u.id = f.user_id where f.id = ${familyId}`;
  if (!f) redirect('/admin');
  await sql`delete from users where id = ${f.user_id}`;
  await audit(admin.id, 'family.delete', `famille ${familyId}`);
  done('/admin');
  redirect('/admin?ok=supprime');
}

/* ---------- Administrateurs ---------- */

export async function createAdminAction(_prev: TempPasswordState, fd: FormData): Promise<TempPasswordState> {
  const admin = await requireAdmin();
  const email = z.string().trim().toLowerCase().email().safeParse(str(fd, 'email'));
  if (!email.success) return { ok: false, message: 'Email invalide.' };
  const [exists] = await sql<{ role: string }[]>`select role from users where email = ${email.data}`;
  if (exists) {
    return { ok: false, message: exists.role === 'admin' ? 'Cette personne est déjà administratrice.' : 'Cet email est celui d’un compte famille : utilisez une autre adresse.' };
  }
  const password = generateTempPassword();
  await sql`insert into users (email, password_hash, role, must_change_password)
            values (${email.data}, ${await hashPassword(password)}, 'admin', true)`;
  await audit(admin.id, 'admin.create', email.data);
  done('/admin/administrateurs');
  return { ok: true, message: 'Administrateur ajouté.', email: email.data, password };
}

export async function removeAdminAction(fd: FormData) {
  const admin = await requireAdmin();
  const userId = id(fd, 'userId');
  if (userId === admin.id) redirect('/admin/administrateurs?erreur=soi');
  try {
    await sql`delete from users where id = ${userId} and role = 'admin'`;
  } catch {
    redirect('/admin/administrateurs?erreur=dernier');
  }
  await audit(admin.id, 'admin.remove', userId);
  done('/admin/administrateurs');
}

/** Valider une famille inscrite en ligne : elle accède alors aux cours publiés. */
export async function approveFamilyAction(fd: FormData) {
  const admin = await requireAdmin();
  const familyId = id(fd);
  await sql`update families set status = 'active', approved_at = now() where id = ${familyId}`;
  await audit(admin.id, 'family.approve', familyId);
  done('/admin');
}

/* ---------- Utilisateurs ---------- */

/** Supprimer n'importe quel compte (famille ou administrateur), sauf le sien et le dernier administrateur. */
export async function deleteUserAction(fd: FormData) {
  const admin = await requireAdmin();
  const userId = id(fd, 'userId');
  if (userId === admin.id) redirect('/admin?erreur=soi');
  const [u] = await sql<{ email: string; role: string }[]>`select email, role from users where id = ${userId}`;
  if (!u) redirect('/admin');
  try {
    await sql`delete from users where id = ${userId}`;
  } catch {
    redirect('/admin?erreur=dernier');
  }
  await audit(admin.id, 'user.delete', `${u.role} ${userId}`);
  done('/');
  redirect('/admin?ok=supprime');
}

/* ---------- Cohortes ---------- */

const cohortSchema = z.object({
  number: z.coerce.number().int().min(1).max(9999),
  startDate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
  description: z.string().max(2000),
});

export async function createCohortAction(fd: FormData) {
  await requireAdmin();
  const parsed = cohortSchema.safeParse({ number: str(fd, 'number'), startDate: str(fd, 'startDate'), description: str(fd, 'description') });
  if (!parsed.success) redirect('/admin/cohortes?erreur=champs');
  const d = parsed.data;
  const [exists] = await sql`select 1 from cohorts where number = ${d.number}`;
  if (exists) redirect('/admin/cohortes?erreur=numero');
  const [c] = await sql<{ id: string }[]>`
    insert into cohorts (number, start_date, description) values (${d.number}, ${d.startDate || null}, ${d.description}) returning id`;
  redirect(`/admin/cohortes/${c!.id}`);
}

export async function updateCohortAction(fd: FormData) {
  await requireAdmin();
  const cohortId = id(fd);
  const parsed = cohortSchema.safeParse({ number: str(fd, 'number'), startDate: str(fd, 'startDate'), description: str(fd, 'description') });
  if (!parsed.success) redirect(`/admin/cohortes/${cohortId}?erreur=champs`);
  const d = parsed.data;
  const [taken] = await sql`select 1 from cohorts where number = ${d.number} and id <> ${cohortId}`;
  if (taken) redirect(`/admin/cohortes/${cohortId}?erreur=numero`);
  await sql`update cohorts set number = ${d.number}, start_date = ${d.startDate || null}, description = ${d.description} where id = ${cohortId}`;
  done('/');
  redirect(`/admin/cohortes/${cohortId}?ok=1`);
}

/** Cours associés : on enregistre exactement la liste cochée. */
export async function setCohortCoursesAction(fd: FormData) {
  await requireAdmin();
  const cohortId = id(fd);
  const courseIds = fd.getAll('courseId').map(String).filter(isUuid);
  await sql.begin(async (tx) => {
    await tx`delete from cohort_courses where cohort_id = ${cohortId}`;
    for (const c of courseIds) await tx`insert into cohort_courses (cohort_id, course_id) values (${cohortId}, ${c}) on conflict do nothing`;
  });
  done('/');
}

/** Rattacher une famille (elle quitte sa cohorte précédente : une seule cohorte à la fois). */
export async function addCohortMemberAction(fd: FormData) {
  await requireAdmin();
  const cohortId = id(fd);
  const familyId = id(fd, 'familyId');
  await sql`insert into cohort_members (cohort_id, family_id) values (${cohortId}, ${familyId})
            on conflict (family_id) do update set cohort_id = excluded.cohort_id, joined_at = now()`;
  done('/');
}

export async function removeCohortMemberAction(fd: FormData) {
  await requireAdmin();
  await sql`delete from cohort_members where cohort_id = ${id(fd)} and family_id = ${id(fd, 'familyId')}`;
  done('/');
}

export async function addAnnouncementAction(fd: FormData) {
  await requireAdmin();
  const cohortId = id(fd);
  const t = title(fd);
  if (!t) return;
  await sql`insert into announcements (cohort_id, title, body, pinned)
            values (${cohortId}, ${t}, ${str(fd, 'body').slice(0, 5000)}, ${fd.get('pinned') === 'oui'})`;
  done('/');
}

export async function deleteAnnouncementAction(fd: FormData) {
  await requireAdmin();
  await sql`delete from announcements where id = ${id(fd)}`;
  done('/');
}

/** Dupliquer : même structure et mêmes cours, SANS les familles ni les annonces. */
export async function duplicateCohortAction(fd: FormData) {
  await requireAdmin();
  const sourceId = id(fd);
  const startDate = str(fd, 'startDate');
  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) redirect(`/admin/cohortes/${sourceId}?erreur=champs`);
  const newId = await sql.begin(async (tx) => {
    const [src] = await tx<{ description: string }[]>`select description from cohorts where id = ${sourceId}`;
    if (!src) throw new Error('Cohorte introuvable');
    const [c] = await tx<{ id: string }[]>`
      insert into cohorts (number, start_date, description)
      values ((select coalesce(max(number), 0) + 1 from cohorts), ${startDate || null}, ${src.description}) returning id`;
    await tx`insert into cohort_courses (cohort_id, course_id) select ${c!.id}, course_id from cohort_courses where cohort_id = ${sourceId}`;
    return c!.id;
  });
  redirect(`/admin/cohortes/${newId}?ok=duplique`);
}

export async function deleteCohortAction(fd: FormData) {
  const admin = await requireAdmin();
  const cohortId = id(fd);
  await sql`delete from cohorts where id = ${cohortId}`;
  await audit(admin.id, 'cohort.delete', cohortId);
  done('/');
  redirect('/admin/cohortes');
}

/** Contenu interactif d'une leçon (lien d'intégration https). */
export async function setEmbedAction(fd: FormData) {
  await requireAdmin();
  const lessonId = id(fd);
  const raw = str(fd, 'embedUrl');
  let url: string | null = null;
  if (raw) {
    // On accepte un lien https ou un code <iframe src="https://..."> collé depuis Genially, Canva, H5P...
    const m = raw.match(/src=["']([^"']+)["']/i);
    const candidate = (m?.[1] ?? raw).trim();
    try {
      const u = new URL(candidate);
      if (u.protocol !== 'https:') throw new Error();
      url = u.toString();
    } catch {
      redirect(`/admin/lecons/${lessonId}?erreur=lien`);
    }
  }
  await sql`update lessons set embed_url = ${url} where id = ${lessonId}`;
  done('/');
  redirect(`/admin/lecons/${lessonId}?ok=1`);
}
