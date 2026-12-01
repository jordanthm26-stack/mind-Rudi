-- Protection contre les essais de mots de passe en série : on mémorise les échecs de connexion.
create table login_failures (
  id bigserial primary key,
  email text not null,
  at timestamptz not null default now()
);
create index login_failures_email_idx on login_failures(email, at desc);
