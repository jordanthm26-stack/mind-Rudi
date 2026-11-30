import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { getVisibleLesson } from '@/lib/content';

// Position de lecture envoyée par le lecteur vidéo (pause, toutes les 30 s, fin de vidéo).
const body = z.object({
  lessonId: z.string().uuid(),
  positionS: z.number().int().min(0).max(36_000),
  ended: z.boolean().optional(),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user?.family || user.family.status !== 'active') return NextResponse.json({ error: 'Réservé aux familles' }, { status: 403 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Requête invalide' }, { status: 400 });
  const { lessonId, positionS, ended } = parsed.data;
  if (!(await getVisibleLesson(lessonId, { familyId: user.family.id, isAdmin: false }))) return NextResponse.json({ error: 'Leçon introuvable' }, { status: 404 });

  if (ended) {
    await sql`insert into lesson_progress (family_id, lesson_id, status, position_s, completed_at)
              values (${user.family.id}, ${lessonId}, 'completed', 0, now())
              on conflict (family_id, lesson_id) do update set status = 'completed', position_s = 0,
                completed_at = coalesce(lesson_progress.completed_at, now()), updated_at = now()`;
  } else {
    await sql`insert into lesson_progress (family_id, lesson_id, status, position_s)
              values (${user.family.id}, ${lessonId}, 'started', ${positionS})
              on conflict (family_id, lesson_id) do update set position_s = ${positionS}, updated_at = now()`;
  }
  return NextResponse.json({ ok: true });
}
