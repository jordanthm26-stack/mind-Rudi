// Applique les migrations SQL (db/migrations/*.sql) dans l'ordre, une seule fois chacune.
// Lancé automatiquement au démarrage (npm start).
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL manquant : impossible de migrer.');
  process.exit(1);
}
const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
  await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const dir = path.join(process.cwd(), 'db', 'migrations');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const done = new Set((await sql`select name from schema_migrations`).map((r) => r.name));

  for (const file of files) {
    if (done.has(file)) continue;
    const body = await readFile(path.join(dir, file), 'utf8');
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into schema_migrations (name) values (${file})`;
    });
    console.log(`Migration appliquée : ${file}`);
  }

  // Ménage : sessions expirées et anciens échecs de connexion.
  await sql`delete from sessions where expires_at < now()`;
  await sql`delete from login_failures where at < now() - interval '1 day'`;

  // L'administrateur crée lui-même son compte sur /inscription avec l'email ADMIN_EMAIL.
  // Une fois ce compte créé, l'ancien compte provisoire (jamais utilisé) est supprimé.
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (email) {
    // Un compte déjà créé avec l'email administrateur (par ex. inscrit comme famille) devient administrateur.
    const promoted = await sql`update users set role = 'admin', must_change_password = false
                               where email = ${email} and role <> 'admin' returning id`;
    if (promoted.length) {
      await sql`delete from families where user_id = ${promoted[0].id}`;
      await sql`insert into audit_log (action, target) values ('admin.promote_by_env', ${email})`;
      console.log(`Compte ${email} passé administrateur (ADMIN_EMAIL).`);
    }
    const [owner] = await sql`select id from users where email = ${email} and role = 'admin'`;
    if (owner) {
      const removed = await sql`delete from users where role = 'admin' and bootstrap = true and id <> ${owner.id} returning email`;
      for (const r of removed) console.log(`Compte administrateur provisoire supprimé : ${r.email}`);
    } else {
      console.log(`En attente : l'administrateur doit créer son compte sur /inscription avec ${email}.`);
    }
  } else {
    console.warn("ADMIN_EMAIL n'est pas défini : aucun compte administrateur ne peut être créé.");
  }
} catch (err) {
  console.error('Échec de la migration :', err.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
