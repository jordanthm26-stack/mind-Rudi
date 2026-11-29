// Données de démonstration pour tester les deux rôles en local ou en recette.
// Usage : npm run seed   (ne jamais lancer en production avec de vraies familles)
// Crée : admin@demo.local / famille@demo.local (mot de passe : demo-mind-2026)
// et un cours de démonstration publié (sans vidéo ni PDF : à ajouter depuis l'admin).
import postgres from 'postgres';
import bcrypt from 'bcryptjs';

const sql = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
const PASSWORD = 'demo-mind-2026';

try {
  const hash = await bcrypt.hash(PASSWORD, 12);
  await sql`insert into users (email, password_hash, role, must_change_password)
            values ('admin@demo.local', ${hash}, 'admin', false) on conflict (email) do nothing`;
  const [fam] = await sql`insert into users (email, password_hash, role, must_change_password)
            values ('famille@demo.local', ${hash}, 'famille', false)
            on conflict (email) do update set email = excluded.email returning id`;
  await sql`insert into families (user_id, family_name, child_first_name, consent_given_at, consent_version)
            values (${fam.id}, 'Martin', 'Lucas', now(), '2026-11') on conflict (user_id) do nothing`;

  const [{ count }] = await sql`select count(*)::int as count from courses`;
  if (count === 0) {
    const [course] = await sql`insert into courses (title, description, status)
      values ('Le mental du compétiteur', 'Confiance, concentration, stress de match et routines.', 'published') returning id`;
    const plan = [
      ['La confiance', ["Ce que la confiance n'est pas", 'Le carnet des réussites', 'Parler juste après une erreur']],
      ['La concentration', ["Les 3 zones d'attention sur le terrain", 'La routine du lancer franc', 'Revenir dans le match en 5 secondes']],
      ['Le stress de match', ["Comprendre le trac d'avant-match", 'La respiration carrée', 'Préparer le vestiaire']],
    ];
    for (const [i, [title, lessons]] of plan.entries()) {
      const [mod] = await sql`insert into modules (course_id, title, status, position)
        values (${course.id}, ${title}, 'published', ${i}) returning id`;
      for (const [j, l] of lessons.entries()) {
        await sql`insert into lessons (module_id, title, duration_min, status, position)
          values (${mod.id}, ${l}, ${8 + ((i + j) * 3) % 9}, 'published', ${j})`;
      }
    }
  }
  console.log(`Démo prête. Comptes : admin@demo.local et famille@demo.local / ${PASSWORD}`);
} finally {
  await sql.end();
}
