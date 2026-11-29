import 'server-only';
import { sql } from './db';

/*
 * Lecture des contenus.
 * Règle d'accès famille (un seul endroit) : une leçon est visible si elle, son module
 * et son cours sont publiés. L'accès par cohorte et par achat s'ajoutera ici (phases 3 et 6).
 */

export type Status = 'draft' | 'published';

export type LessonSummary = {
  id: string; title: string; durationMin: number | null; status: Status; position: number;
  hasVideo: boolean; pdfCount: number; progress: 'started' | 'completed' | null; positionS: number;
};
export type ModuleTree = { id: string; title: string; status: Status; position: number; lessons: LessonSummary[] };
export type CourseTree = { id: string; title: string; description: string; status: Status; modules: ModuleTree[] };

type Row = {
  course_id: string; course_title: string; course_description: string; course_status: Status; course_position: number;
  module_id: string | null; module_title: string | null; module_status: Status | null; module_position: number | null;
  lesson_id: string | null; lesson_title: string | null; duration_min: number | null; lesson_status: Status | null;
  lesson_position: number | null; has_video: boolean | null; pdf_count: number | null;
  progress: 'started' | 'completed' | null; position_s: number | null;
};

function toTree(rows: Row[]): CourseTree[] {
  const courses = new Map<string, CourseTree>();
  for (const r of rows) {
    let c = courses.get(r.course_id);
    if (!c) {
      c = { id: r.course_id, title: r.course_title, description: r.course_description, status: r.course_status, modules: [] };
      courses.set(r.course_id, c);
    }
    if (!r.module_id) continue;
    let m = c.modules.find((x) => x.id === r.module_id);
    if (!m) {
      m = { id: r.module_id, title: r.module_title ?? '', status: r.module_status ?? 'draft', position: r.module_position ?? 0, lessons: [] };
      c.modules.push(m);
    }
    if (!r.lesson_id) continue;
    m.lessons.push({
      id: r.lesson_id, title: r.lesson_title ?? '', durationMin: r.duration_min, status: r.lesson_status ?? 'draft',
      position: r.lesson_position ?? 0, hasVideo: Boolean(r.has_video), pdfCount: r.pdf_count ?? 0,
      progress: r.progress, positionS: r.position_s ?? 0,
    });
  }
  return [...courses.values()];
}

/** Arbre complet (brouillons compris) : réservé à l'admin. */
export async function getAdminCourse(courseId: string) {
  const rows = await sql<Row[]>`
    select c.id as course_id, c.title as course_title, c.description as course_description, c.status as course_status, c.position as course_position,
           m.id as module_id, m.title as module_title, m.status as module_status, m.position as module_position,
           l.id as lesson_id, l.title as lesson_title, l.duration_min, l.status as lesson_status, l.position as lesson_position,
           (l.video_key is not null) as has_video,
           (select count(*)::int from lesson_files f where f.lesson_id = l.id) as pdf_count,
           null::progress_status as progress, null::int as position_s
    from courses c
    left join modules m on m.course_id = c.id
    left join lessons l on l.module_id = m.id
    where c.id = ${courseId}
    order by m.position, m.created_at, l.position, l.created_at`;
  return toTree(rows)[0] ?? null;
}

/** Contenus publiés uniquement, avec la progression de la famille. */
export async function getFamilyCourses(familyId: string) {
  const rows = await sql<Row[]>`
    select c.id as course_id, c.title as course_title, c.description as course_description, c.status as course_status, c.position as course_position,
           m.id as module_id, m.title as module_title, m.status as module_status, m.position as module_position,
           l.id as lesson_id, l.title as lesson_title, l.duration_min, l.status as lesson_status, l.position as lesson_position,
           (l.video_key is not null) as has_video,
           (select count(*)::int from lesson_files f where f.lesson_id = l.id) as pdf_count,
           p.status as progress, p.position_s
    from courses c
    join modules m on m.course_id = c.id and m.status = 'published'
    join lessons l on l.module_id = m.id and l.status = 'published'
    left join lesson_progress p on p.lesson_id = l.id and p.family_id = ${familyId}
    where c.status = 'published'
    order by c.position, c.created_at, m.position, m.created_at, l.position, l.created_at`;
  return toTree(rows);
}

export type FamilyLesson = {
  id: string; title: string; description: string; durationMin: number | null; videoKey: string | null;
  moduleTitle: string; courseTitle: string; progress: 'started' | 'completed' | null; positionS: number;
  files: { id: string; title: string; sizeBytes: number }[];
};

/** Une leçon pour une famille : null si elle n'est pas publiée (ou n'existe pas). */
export async function getFamilyLesson(lessonId: string, familyId: string): Promise<FamilyLesson | null> {
  if (!isUuid(lessonId)) return null;
  const [l] = await sql<
    { id: string; title: string; description: string; duration_min: number | null; video_key: string | null;
      module_title: string; course_title: string; progress: 'started' | 'completed' | null; position_s: number | null }[]
  >`
    select l.id, l.title, l.description, l.duration_min, l.video_key, m.title as module_title, c.title as course_title,
           p.status as progress, p.position_s
    from lessons l
    join modules m on m.id = l.module_id and m.status = 'published'
    join courses c on c.id = m.course_id and c.status = 'published'
    left join lesson_progress p on p.lesson_id = l.id and p.family_id = ${familyId}
    where l.id = ${lessonId} and l.status = 'published'`;
  if (!l) return null;
  const files = await sql<{ id: string; title: string; size_bytes: string }[]>`
    select id, title, size_bytes from lesson_files where lesson_id = ${lessonId} order by position, created_at`;
  return {
    id: l.id, title: l.title, description: l.description, durationMin: l.duration_min, videoKey: l.video_key,
    moduleTitle: l.module_title, courseTitle: l.course_title, progress: l.progress, positionS: l.position_s ?? 0,
    files: files.map((f) => ({ id: f.id, title: f.title, sizeBytes: Number(f.size_bytes) })),
  };
}

export function isUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

export function flatLessons(courses: CourseTree[]) {
  return courses.flatMap((c) => c.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title, courseTitle: c.title }))));
}

export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}
