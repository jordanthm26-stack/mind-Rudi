-- MIND by Rudi's vision : schéma initial (comptes, familles, contenus, progression).
-- Une migration n'est jamais modifiée une fois déployée : ajoutez un nouveau fichier 002_..., 003_...

create extension if not exists pgcrypto;

create type user_role as enum ('admin', 'famille');
create type content_status as enum ('draft', 'published');
create type progress_status as enum ('started', 'completed');

-- Comptes de connexion. Un compte famille est partagé par les parents et le jeune.
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  role user_role not null,
  must_change_password boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

-- Une famille = un compte. Un seul jeune par famille dans le MVP : son prénom est ici.
-- La progression est rattachée à family_id : pour gérer plusieurs jeunes plus tard,
-- on ajoutera une table learners et une colonne learner_id dans lesson_progress.
create table families (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id) on delete cascade,
  family_name text not null,
  child_first_name text not null,
  consent_given_at timestamptz,
  consent_version text,
  created_at timestamptz not null default now()
);

-- Sessions : on ne stocke que l'empreinte SHA-256 du jeton (le jeton reste dans le cookie).
create table sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index sessions_user_idx on sessions(user_id);

-- Contenus : cours > modules > leçons > fichiers PDF.
create table courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  status content_status not null default 'draft',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  status content_status not null default 'draft',
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index modules_course_idx on modules(course_id, position);

create table lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references modules(id) on delete cascade,
  title text not null,
  description text not null default '',
  duration_min int check (duration_min is null or duration_min between 0 and 600),
  video_key text,
  video_name text,
  status content_status not null default 'draft',
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index lessons_module_idx on lessons(module_id, position);

create table lesson_files (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons(id) on delete cascade,
  title text not null,
  file_key text not null,
  size_bytes bigint not null default 0,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index lesson_files_lesson_idx on lesson_files(lesson_id, position);

-- Progression par famille et par leçon, avec la position de reprise de la vidéo.
create table lesson_progress (
  family_id uuid not null references families(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  status progress_status not null default 'started',
  position_s int not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (family_id, lesson_id)
);

-- Notes privées du formateur sur une famille : jamais affichées côté famille.
create table admin_notes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families(id) on delete cascade,
  author_id uuid references users(id) on delete set null,
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index admin_notes_family_idx on admin_notes(family_id, created_at desc);

-- Fichiers à supprimer du stockage (après suppression d'une leçon ou d'un module).
create table storage_trash (
  file_key text primary key,
  created_at timestamptz not null default now()
);

-- Journal des actions sensibles (nomination d'admin, création de famille...).
create table audit_log (
  id bigserial primary key,
  actor_id uuid references users(id) on delete set null,
  action text not null,
  target text,
  created_at timestamptz not null default now()
);

-- Quand une leçon disparaît, ses fichiers partent à la corbeille du stockage.
create function trash_lesson_files() returns trigger language plpgsql as $$
begin
  if old.video_key is not null then
    insert into storage_trash(file_key) values (old.video_key) on conflict do nothing;
  end if;
  return old;
end $$;
create trigger lessons_trash after delete on lessons for each row execute function trash_lesson_files();

create function trash_file() returns trigger language plpgsql as $$
begin
  insert into storage_trash(file_key) values (old.file_key) on conflict do nothing;
  return old;
end $$;
create trigger lesson_files_trash after delete on lesson_files for each row execute function trash_file();

-- Il reste toujours au moins un administrateur.
create function keep_one_admin() returns trigger language plpgsql as $$
begin
  if (tg_op = 'DELETE' and old.role = 'admin') or (tg_op = 'UPDATE' and old.role = 'admin' and new.role <> 'admin') then
    if (select count(*) from users where role = 'admin' and id <> old.id) = 0 then
      raise exception 'Impossible de retirer le dernier administrateur';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger users_keep_admin before update or delete on users for each row execute function keep_one_admin();
