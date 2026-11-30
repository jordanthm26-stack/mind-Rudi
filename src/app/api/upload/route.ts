import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { isUuid } from '@/lib/content';
import { emptyStorageTrash, newKey, putStream, storageConfigured } from '@/lib/storage';

/*
 * Envoi d'une vidéo ou d'un PDF vers le stockage privé. RÉSERVÉ AUX ADMINISTRATEURS.
 * Le fichier est transmis en flux directement au bucket (pas de limite mémoire).
 */
export const maxDuration = 900;

const LIMITS = { video: 4 * 1024 ** 3, pdf: 200 * 1024 ** 2 } as const;
const TYPES = {
  video: ['video/mp4', 'video/quicktime', 'video/webm'],
  pdf: ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav'],
} as const;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Réservé aux administrateurs.' }, { status: 403 });
  if (!storageConfigured()) return NextResponse.json({ error: 'Le stockage des fichiers n’est pas configuré (variables S3_*).' }, { status: 503 });

  const url = new URL(request.url);
  const lessonId = url.searchParams.get('lessonId') ?? '';
  const kind = url.searchParams.get('kind');
  const name = (url.searchParams.get('name') ?? 'fichier').slice(0, 200);
  if (!isUuid(lessonId) || (kind !== 'video' && kind !== 'pdf')) return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });

  const type = (request.headers.get('content-type') ?? '').split(';')[0]!.trim();
  if (!(TYPES[kind] as readonly string[]).includes(type)) {
    return NextResponse.json({ error: kind === 'video' ? 'Format accepté : MP4, MOV ou WebM.' : 'Formats acceptés : PDF, image (PNG, JPG, WebP) ou audio (MP3, M4A, WAV).' }, { status: 415 });
  }
  const size = Number(request.headers.get('content-length') ?? 0);
  if (size > LIMITS[kind]) {
    return NextResponse.json({ error: kind === 'video' ? 'Vidéo trop lourde (4 Go maximum).' : 'Document trop lourd (200 Mo maximum).' }, { status: 413 });
  }
  const [lesson] = await sql`select 1 from lessons where id = ${lessonId}`;
  if (!lesson || !request.body) return NextResponse.json({ error: 'Leçon introuvable.' }, { status: 404 });

  const key = newKey(kind === 'video' ? 'videos' : 'documents', name);
  await putStream(key, request.body, type);

  if (kind === 'video') {
    await sql`insert into storage_trash (file_key) select video_key from lessons where id = ${lessonId} and video_key is not null on conflict do nothing`;
    await sql`update lessons set video_key = ${key}, video_name = ${name} where id = ${lessonId}`;
    await emptyStorageTrash();
  } else {
    const title = name.replace(/\.[a-z0-9]{2,5}$/i, '');
    await sql`insert into lesson_files (lesson_id, title, file_key, size_bytes, content_type, position)
              values (${lessonId}, ${title}, ${key}, ${size}, ${type}, (select coalesce(max(position), -1) + 1 from lesson_files where lesson_id = ${lessonId}))`;
  }
  return NextResponse.json({ ok: true });
}
