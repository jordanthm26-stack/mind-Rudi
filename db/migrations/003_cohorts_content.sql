-- Cohortes (groupes de familles qui démarrent ensemble) et contenus enrichis des leçons.

create table cohorts (
  id uuid primary key default gen_random_uuid(),
  number int not null unique check (number > 0),
  start_date date,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- Cours associés à une cohorte. Règle d'accès : un cours publié rattaché à au moins une cohorte
-- n'est visible que par les familles de ces cohortes ; un cours publié sans cohorte est visible par tous.
create table cohort_courses (
  cohort_id uuid not null references cohorts(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  primary key (cohort_id, course_id)
);

-- Une famille appartient à une seule cohorte à la fois.
create table cohort_members (
  cohort_id uuid not null references cohorts(id) on delete cascade,
  family_id uuid not null unique references families(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (cohort_id, family_id)
);

create table announcements (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references cohorts(id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  body text not null default '',
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);
create index announcements_cohort_idx on announcements(cohort_id, pinned desc, created_at desc);

-- Leçons : contenu interactif intégré (Genially, H5P, Canva, formulaire...), en https uniquement.
alter table lessons add column embed_url text check (embed_url is null or embed_url like 'https://%');

-- Fichiers de leçon : PDF, images ou audio (type mémorisé pour l'affichage).
alter table lesson_files add column content_type text not null default 'application/pdf';
