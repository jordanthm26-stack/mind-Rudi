-- Inscription en ligne : une famille inscrite seule attend la validation d'un administrateur.
create type family_status as enum ('pending', 'active');

alter table families
  add column status family_status not null default 'active',
  add column approved_at timestamptz,
  add column self_registered boolean not null default false;

-- Familles déjà existantes (créées par l'admin) : actives.
update families set approved_at = created_at where approved_at is null;

-- Compte administrateur provisoire créé automatiquement au premier démarrage.
-- Il est supprimé dès que l'administrateur a créé son propre compte (email ADMIN_EMAIL).
alter table users add column bootstrap boolean not null default false;
update users set bootstrap = true where role = 'admin' and last_seen_at is null;
