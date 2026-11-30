'use server';

import { revalidatePath } from 'next/cache';
import { requireViewer } from '@/lib/auth';
import { sql } from '@/lib/db';
import { getVisibleLesson } from '@/lib/content';

/** Marquer une leçon terminée (ou la rouvrir). Vérifie que la leçon est accessible à la famille. */
export async function toggleCompletedAction(formData: FormData) {
  const viewer = await requireViewer();
  if (!viewer.familyId) return; // l'administrateur n'a pas de progression
  const familyId = viewer.familyId;
  const lessonId = String(formData.get('lessonId') ?? '');
  const lesson = await getVisibleLesson(lessonId, viewer);
  if (!lesson) return;
  if (lesson.progress === 'completed') {
    await sql`update lesson_progress set status = 'started', completed_at = null, updated_at = now()
              where family_id = ${familyId} and lesson_id = ${lessonId}`;
  } else {
    await sql`insert into lesson_progress (family_id, lesson_id, status, completed_at)
              values (${familyId}, ${lessonId}, 'completed', now())
              on conflict (family_id, lesson_id) do update set status = 'completed', completed_at = now(), updated_at = now()`;
  }
  revalidatePath('/', 'layout');
}
