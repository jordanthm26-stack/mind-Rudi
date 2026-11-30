import 'server-only';
import { randomUUID } from 'node:crypto';
import { S3Client, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { sql } from './db';

/*
 * Stockage privé des vidéos et PDF (bucket S3 Railway).
 * Rien n'est public : chaque lecture passe par une URL signée valable quelques heures,
 * délivrée seulement après vérification des droits.
 */

let client: S3Client | null = null;
function s3() {
  if (!client) {
    client = new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION || 'auto',
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID ?? '',
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '',
      },
    });
  }
  return client;
}
const bucket = () => process.env.S3_BUCKET ?? '';

export function storageConfigured() {
  return Boolean(process.env.S3_ENDPOINT && process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID);
}

export function newKey(folder: 'videos' | 'documents', filename: string) {
  const ext = (filename.split('.').pop() ?? 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5);
  return `${folder}/${randomUUID()}.${ext || 'bin'}`;
}

/** Envoi en flux : la vidéo n'est jamais chargée entièrement en mémoire. */
export async function putStream(key: string, body: ReadableStream<Uint8Array>, contentType: string) {
  const upload = new Upload({
    client: s3(),
    params: { Bucket: bucket(), Key: key, Body: body, ContentType: contentType },
    partSize: 10 * 1024 * 1024,
    queueSize: 3,
  });
  await upload.done();
}

export async function signedUrl(key: string, opts: { seconds?: number; downloadName?: string } = {}) {
  const command = new GetObjectCommand({
    Bucket: bucket(),
    Key: key,
    ResponseContentDisposition: opts.downloadName
      ? `attachment; filename*=UTF-8''${encodeURIComponent(opts.downloadName)}`
      : undefined,
  });
  return getSignedUrl(s3(), command, { expiresIn: opts.seconds ?? 4 * 3600 });
}

export async function deleteObject(key: string) {
  await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

/** Vide la corbeille alimentée par les triggers SQL (suppression de leçons, modules, PDF). */
export async function emptyStorageTrash() {
  if (!storageConfigured()) return;
  const rows = await sql<{ file_key: string }[]>`select file_key from storage_trash limit 50`;
  for (const { file_key } of rows) {
    try {
      await deleteObject(file_key);
      await sql`delete from storage_trash where file_key = ${file_key}`;
    } catch {
      // On réessaiera au prochain passage.
    }
  }
}
