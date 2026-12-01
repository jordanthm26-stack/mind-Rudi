# MIND by Rudi's vision — plateforme de formation

Plateforme de préparation mentale pour jeunes basketteurs (13-16 ans) et leur famille.
Interface en français, mode sombre, mobile d'abord avec une vraie mise en page ordinateur.

## Ce qui est en place (version 0.1)

| Domaine | État |
|---|---|
| Connexion email + mot de passe, sessions multi-appareils | ✅ |
| Rôles `admin` / `famille`, contrôle côté serveur sur chaque page, action et API | ✅ |
| Création des comptes famille par l'admin (mot de passe provisoire) | ✅ |
| Inscription en ligne des familles (`/inscription`), validation par l'admin avant accès | ✅ |
| Compte administrateur : créé via le même formulaire `/inscription` avec l'email `ADMIN_EMAIL` | ✅ |
| Première connexion : mot de passe personnel + consentement parental horodaté | ✅ |
| Nommer / retirer un administrateur depuis l'interface (jamais moins d'un admin) | ✅ |
| Cours > modules > leçons : création, modification, ordre, brouillon/publié, suppression | ✅ |
| Envoi de vidéos (4 Go max) et de PDF vers un stockage privé, lecture par URL signée | ✅ |
| Progression par leçon, reprise de la vidéo, « marquer comme terminée » | ✅ |
| Fiche famille admin : progression, dernière connexion, notes privées, réinitialisation, suppression RGPD | ✅ |
| Tableau de bord admin : familles, inactives, jamais connectées, contenus | ✅ |
| Interface unique : l'admin utilise la même plateforme que les familles + section « Administration » | ✅ |
| Tableau de bord « Utilisateurs » : tous les comptes, validation, suppression | ✅ |
| Cohortes : création, cours associés, familles, annonces, duplication | ✅ |
| Leçons : vidéo, texte, contenu interactif intégré (Genially, H5P, Canva…), documents PDF / image / audio | ✅ |
| Calendrier et lives, rappels email, .ics | ⏳ phase 4 |
| Paiement Stripe (comptant / 3 fois), Customer Portal | ⏳ phase 6 |
| Lien magique et emails transactionnels (Resend) | ⏳ |
| Export JSON des données d'une famille | ⏳ |

## Pile technique

- **Next.js 16** (App Router, Server Actions) + TypeScript strict + Tailwind CSS 4
- **PostgreSQL** (Railway) — requêtes SQL explicites avec la librairie `postgres`, migrations versionnées dans `db/migrations/`
- **Stockage S3** (bucket Railway, région Amsterdam) pour les vidéos et PDF, jamais publics
- **bcryptjs** (mots de passe), **zod** (validation des entrées)
- Polices auto-hébergées (`@fontsource`) : aucun appel à Google, aucun traceur

> Choix par rapport au cahier des charges : Railway remplace Supabase + Vercel (demande du propriétaire).
> L'authentification et le contrôle d'accès sont donc faits par l'application : toute lecture
> passe par `src/lib/content.ts` (une seule règle : leçon, module et cours publiés, et cours sans cohorte
> ou dans la cohorte de la famille) et toute action admin
> commence par `requireAdmin()` (`src/lib/auth.ts`).

## Arborescence

```
db/migrations/        SQL versionné (ne jamais modifier un fichier déjà déployé : en ajouter un nouveau)
scripts/migrate.mjs   applique les migrations + crée le premier admin (lancé à chaque démarrage)
scripts/seed.mjs      données de démonstration (comptes admin@demo.local / famille@demo.local)
src/proxy.ts          redirige vers /connexion sans cookie de session
src/lib/              auth.ts, db.ts, content.ts (règles d'accès), storage.ts (S3)
src/app/(famille)/    Accueil, Cours, Leçon, Calendrier, Cohorte, Compte
src/app/admin/        Utilisateurs (tableau de bord), Cours, Leçons, Cohortes, Fiche famille, Administrateurs
src/app/actions/      Server Actions (auth, progression, administration)
src/app/api/          upload (admin), fichiers (PDF signés), progress (lecture vidéo), health
src/app/globals.css   design system : TOUTES les couleurs et polices (modifiables en un seul endroit)
```

## Développement local

```bash
cp .env.example .env        # puis renseigner DATABASE_URL (Postgres 16)
npm install
npm run migrate
npm run seed                # facultatif : comptes et cours de démonstration
npm run dev
```

Comptes de démonstration : `admin@demo.local` et `famille@demo.local`, mot de passe `demo-mind-2026`.

## Déploiement sur Railway

Le projet Railway contient trois éléments :

1. **Postgres** (base de données)
2. **Bucket** `mind-media` (région `ams`, Amsterdam)
3. **Service web** relié au dépôt GitHub (déploiement automatique à chaque push sur `main`)

Variables du service web :

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
| `S3_ENDPOINT` | `${{mind-media.ENDPOINT}}` |
| `S3_BUCKET` | `${{mind-media.BUCKET}}` |
| `S3_ACCESS_KEY_ID` | `${{mind-media.ACCESS_KEY_ID}}` |
| `S3_SECRET_ACCESS_KEY` | `${{mind-media.SECRET_ACCESS_KEY}}` |
| `S3_REGION` | `${{mind-media.REGION}}` |
| `ADMIN_EMAIL` | email du formateur. Le compte créé (ou déjà existant) avec cette adresse sur `/inscription` est administrateur |
| `CONSENT_VERSION` | version de la politique de confidentialité, ex. `2026-11` |

Au démarrage (`npm start`), le site applique les migrations puis teste le stockage : la ligne
`Stockage : OK` (ou `Stockage : ÉCHEC …`) apparaît dans les journaux Railway. Le contrôle de santé est `/api/health`.

> Déploiement automatique : si un push sur `main` ne déclenche rien, l'application GitHub de Railway n'a pas accès
> au dépôt (Railway → Account Settings → Integrations → GitHub → ajouter le dépôt).

### Nom de domaine `app.institutmind.com`

Dans Railway : service web → Settings → Networking → *Custom Domain* → `app.institutmind.com`,
puis créer chez le registrar l'enregistrement **CNAME** indiqué par Railway.

### Emails (à venir, Resend) — réglages DNS sur `institutmind.com`

- **SPF** : TXT sur le sous-domaine d'envoi fourni par Resend (ex. `send`) : `v=spf1 include:amazonses.com ~all`
- **DKIM** : TXT `resend._domainkey` avec la clé fournie par Resend
- **DMARC** : TXT `_dmarc` : `v=DMARC1; p=none; rua=mailto:contact@institutmind.com` (passer à `p=quarantine` après 2-4 semaines sans problème)

## Créer un nouvel administrateur

- **Premier administrateur** : définir `ADMIN_EMAIL` sur Railway, puis créer un compte sur `/inscription` avec cet email (les champs famille sont ignorés).
  À faire juste après la mise en ligne : tant que ce compte n'existe pas, quiconque connaît l'email pourrait le créer.
- **Autres administrateurs** : *Administrateurs* → « Nommer un administrateur ». Un mot de passe provisoire s'affiche une fois.
- **Si plus aucun admin ne peut se connecter** : en base, `update users set role = 'admin' where email = '...';`
  Un trigger garde toujours au moins un administrateur : le dernier ne peut pas être supprimé.

## Comptes de services (propriété du formateur)

| Service | Usage | À configurer |
|---|---|---|
| GitHub | code source | dépôt privé, développeur invité comme collaborateur |
| Railway | hébergement, base, stockage | projet `mind`, variables ci-dessus, domaine personnalisé |
| Registrar `institutmind.com` | domaine | CNAME `app`, puis SPF/DKIM/DMARC |
| Resend (à venir) | emails | domaine vérifié, clé API |
| Stripe (à venir) | paiements | produits, webhooks, Customer Portal |

## RGPD

- Données du jeune limitées au prénom et à la progression ; consentement parental horodaté avec sa version.
- Aucun traceur ; seul cookie : la session (strictement nécessaire).
- Suppression définitive d'un compte depuis « Utilisateurs » ou la fiche famille (compte, progression, notes).

## Sécurité

- Mots de passe hachés (bcrypt), sessions en base (seule l'empreinte du jeton est stockée), cookie `HttpOnly` / `Secure` / `SameSite=Lax`.
- Connexion suspendue 15 minutes après 8 échecs sur un même email (`login_failures`).
- Changer son mot de passe déconnecte tous les autres appareils.
- 30 inscriptions en ligne par heure au maximum ; champ piège anti-robots ; validation de chaque famille par l'admin.
- Vidéos et documents privés : accès par URL signée de courte durée, délivrée après contrôle des droits.
- Contenus interactifs affichés dans un cadre isolé (`sandbox`), liens `https` uniquement.

## Vérification avant mise en ligne

Pas encore de suite de tests automatisée dans le dépôt. La vérification du 1er décembre 2026 a été faite avec un
script de parcours (Playwright) sur une base neuve : accès anonyme, inscription admin et famille, validation,
droits famille / admin, brouillons, cloisonnement par cohorte, progression, limitation des connexions,
changement de mot de passe, suppression de compte, et affichage sans débordement de 360 à 1920 px.
À ajouter : ces mêmes parcours en tests versionnés, et un test d'envoi de fichier sur le stockage réel.
- Base et fichiers hébergés en Europe (choisir la région EU pour chaque service Railway).
- Pages Confidentialité, CGV et Mentions légales prévues : textes à rédiger et faire valider.
