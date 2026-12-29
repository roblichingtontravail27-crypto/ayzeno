-- ============================================================================
-- AYZENO — Schéma complet Supabase (Gaming Top-Up, Carte Meru, Inscrits & Admin)
-- À exécuter dans Supabase -> SQL Editor -> New query
-- Ce script est idempotent (peut être relancé sans erreur).
-- ============================================================================

-- 1. Schéma privé non exposé à l'API publique (pour les fonctions de sécurité)
create schema if not exists private;
revoke all on schema private from public;

-- 2. Table des utilisateurs inscrits (liée à auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  role text not null default 'client' check (role in ('client', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_created_at on public.profiles (created_at desc);

-- 3. Fonction sécurisée pour vérifier si l'utilisateur connecté est admin
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

-- 4. Empêcher un client de modifier son propre rôle depuis l'API publique
create or replace function private.protect_profile_role()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and current_user in ('anon', 'authenticated') then
    raise exception 'Modification du role non autorisee';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

grant execute on function private.protect_profile_role() to authenticated;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
  before update on public.profiles
  for each row
  execute function private.protect_profile_role();

-- 5. Créer automatiquement un profil à chaque nouvelle inscription (auth.users)
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), ''),
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();

-- 6. Table principale des demandes AYZENO
create table if not exists public.ayzeno_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  service_type text not null check (service_type in ('gaming_topup', 'meru_card')),
  status text not null default 'recue' check (status in ('recue', 'en_cours', 'terminee', 'annulee')),

  -- Contact commun
  phone text not null,
  note text,

  -- Champs Gaming Top-Up & Paiement MonCash
  game text,
  package_label text,
  player_id text,
  player_nickname text,
  payment_method text not null default 'manuel' check (payment_method in ('manuel', 'moncash')),
  amount_gds integer check (amount_gds is null or amount_gds > 0),
  payment_status text not null default 'en_attente' check (payment_status in ('en_attente', 'paye', 'echoue', 'annule')),
  moncash_tx_id text,

  -- Champs Carte de débit Meru
  full_name text,
  email text,
  country text default 'Haïti',
  card_purpose text,
  consent boolean not null default false,

  -- Lien avec le compte utilisateur connecté (optionnel pour invités)
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),

  -- Cohérence des champs selon le service
  constraint valid_topup_fields check (
    service_type <> 'gaming_topup'
    or (game is not null and package_label is not null and player_id is not null)
  ),
  constraint valid_meru_fields check (
    service_type <> 'meru_card'
    or (full_name is not null and email is not null and consent = true)
  )
);

-- 7. Index de performance
create index if not exists idx_ayzeno_requests_created_at
  on public.ayzeno_requests (created_at desc);

create index if not exists idx_ayzeno_requests_service_type
  on public.ayzeno_requests (service_type);

create index if not exists idx_ayzeno_requests_user_id
  on public.ayzeno_requests (user_id);

-- 8. Sécurité RLS & droits Data API sur public.profiles
alter table public.profiles enable row level security;

revoke all on table public.profiles from anon;
grant select, update on table public.profiles to authenticated;

drop policy if exists "Voir son profil ou tous si admin" on public.profiles;
create policy "Voir son profil ou tous si admin"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id or private.is_admin());

drop policy if exists "Modifier son propre profil" on public.profiles;
create policy "Modifier son propre profil"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 9. Sécurité RLS & droits Data API sur public.ayzeno_requests
alter table public.ayzeno_requests enable row level security;

grant usage on schema public to anon, authenticated;
grant insert on table public.ayzeno_requests to anon, authenticated;
grant select, update on table public.ayzeno_requests to authenticated;

drop policy if exists "Autoriser creation demande publique" on public.ayzeno_requests;
create policy "Autoriser creation demande publique"
  on public.ayzeno_requests
  for insert
  to anon, authenticated
  with check (
    status = 'recue'
    and (user_id is null or user_id = (select auth.uid()))
  );

drop policy if exists "Lire uniquement ses propres demandes" on public.ayzeno_requests;
drop policy if exists "Lire ses propres demandes ou toutes si admin" on public.ayzeno_requests;
create policy "Lire ses propres demandes ou toutes si admin"
  on public.ayzeno_requests
  for select
  to authenticated
  using ((select auth.uid()) = user_id or private.is_admin());

drop policy if exists "Admin peut mettre a jour les demandes" on public.ayzeno_requests;
create policy "Admin peut mettre a jour les demandes"
  on public.ayzeno_requests
  for update
  to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- 10. Fonction RPC sécurisée pour le suivi client par numéro de référence
-- Renvoie uniquement référence, type de service, statut et date (aucune donnée personnelle)
create or replace function public.get_request_status(p_reference text)
returns table (
  reference text,
  service_type text,
  status text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select r.reference, r.service_type, r.status, r.created_at
  from public.ayzeno_requests r
  where upper(r.reference) = upper(trim(p_reference))
  limit 1;
$$;

revoke all on function public.get_request_status(text) from public;
grant execute on function public.get_request_status(text) to anon, authenticated;
