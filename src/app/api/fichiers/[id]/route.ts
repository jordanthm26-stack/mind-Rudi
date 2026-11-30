import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { sql } from '@/lib/db';
import { getVisibleLesson, isUuid } from '@/lib/content';
import { signedUrl } from '@/lib/storage';

// Téléchargement d'un PDF : droits vérifiés, puis redirection vers une URL signée de courte durée.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Non connecté' }, { status: 401 });
  if (!isUuid(id)) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

  const [file] = await sql<{ lesson_id: string; title: string; file_key: string; content_type: string }[]>`
    select lesson_id, title, file_key, content_type from lesson_files where id = ${id}`;
  if (!file) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

  const allowed = user.role === 'admin' || (user.family && user.family.status === 'active' && (await getVisibleLesson(file.lesson_id, { familyId: user.family.id, isAdmin: false })));
  if (!allowed) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });

  // Ouverture dans le navigateur (lecture) ; « ?telecharger » force le téléchargement.
  const download = new URL(_request.url).searchParams.has('telecharger');
  const ext = file.file_key.split('.').pop() ?? '';
  const name = file.title.toLowerCase().endsWith(`.${ext}`) ? file.title : `${file.title}.${ext}`;
  return NextResponse.redirect(await signedUrl(file.file_key, { seconds: 600, downloadName: download ? name : undefined }));
}
