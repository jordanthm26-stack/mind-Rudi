import 'server-only';
import postgres from 'postgres';

// Un seul pool de connexions pour toute l'application (réutilisé entre les rechargements en dev).
const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

export const sql =
  globalForDb.sql ??
  postgres(process.env.DATABASE_URL ?? '', {
    max: 10,
    idle_timeout: 30,
    onnotice: () => {},
  });

if (process.env.NODE_ENV !== 'production') globalForDb.sql = sql;

export async function audit(actorId: string | null, action: string, target?: string) {
  await sql`insert into audit_log (actor_id, action, target) values (${actorId}, ${action}, ${target ?? null})`;
}
