// Vérifie au démarrage que le stockage des vidéos et documents répond (écriture, lecture, suppression).
// N'empêche jamais le site de démarrer : le résultat est simplement écrit dans les journaux.
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_REGION } = process.env;
if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
  console.warn('Stockage : non configuré (variables S3_* manquantes). Envoi de vidéos et documents désactivé.');
} else {
  const s3 = new S3Client({
    endpoint: S3_ENDPOINT,
    region: S3_REGION || 'auto',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
    credentials: { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY },
  });
  const Key = 'diagnostic/demarrage.txt';
  try {
    await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET, Key, Body: 'ok', ContentType: 'text/plain' }));
    const got = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key }));
    const text = await got.Body.transformToString();
    await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key }));
    console.log(text === 'ok' ? 'Stockage : OK (écriture, lecture et suppression réussies).' : 'Stockage : lecture inattendue.');
  } catch (err) {
    console.error(`Stockage : ÉCHEC (${err.name}: ${err.message}). L'envoi de vidéos et documents ne fonctionnera pas.`);
  }
}
