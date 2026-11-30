// Applique les migrations SQL (db/migrations/*.sql) dans l'ordre, une seule fois chacune.
// Crée ensuite le premier administrateur si ADMIN_EMAIL et ADMIN_PASSWORD sont définis
// et qu'aucun administrateur n'existe encore. Lancé automatiquement au démarrage (npm start).
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';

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

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const [{ count }] = await sql`select count(*)::int as count from users where role = 'admin'`;
  if (count === 0 && email && password) {
    if (password.length < 10) throw new Error('ADMIN_PASSWORD doit faire au moins 10 caractères.');
    const hash = await bcrypt.hash(password, 12);
    await sql`insert into users (email, password_hash, role, must_change_password)
              values (${email}, ${hash}, 'admin', true)
              on conflict (email) do update set role = 'admin'`;
    console.log(`Premier administrateur créé : ${email} (changement de mot de passe demandé à la 1re connexion).`);
  } else if (count === 0) {
    console.warn('Aucun administrateur : définissez ADMIN_EMAIL et ADMIN_PASSWORD puis redémarrez.');
  } else if (count === 1 && email) {
    // Un seul administrateur : son email de connexion suit la variable ADMIN_EMAIL (réglable sur Railway).
    // Le mot de passe ne change pas. Avec plusieurs administrateurs, rien n'est modifié automatiquement.
    const [admin] = await sql`select id, email from users where role = 'admin'`;
    if (admin.email !== email) {
      const [taken] = await sql`select role from users where email = ${email}`;
      if (taken) {
        console.warn(`ADMIN_EMAIL ignoré : ${email} est déjà utilisé par un autre compte.`);
      } else {
        await sql`update users set email = ${email} where id = ${admin.id}`;
        await sql`insert into audit_log (action, target) values ('admin.email_change', ${email})`;
        console.log(`Email de l'administrateur mis à jour : ${email}`);
      }
    }
  }
} catch (err) {
  console.error('Échec de la migration :', err.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
