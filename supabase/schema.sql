-- ============================================================================
-- AYZENO — Schéma complet Supabase (Gaming Top-Up & Demande de Carte Meru)
-- À exécuter dans Supabase -> SQL Editor -> New query
-- Ce script est idempotent (peut être relancé sans erreur).
-- ============================================================================

-- 1. Table principale des demandes AYZENO
create table if not exists public.ayzeno_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  service_type text not null check (service_type in ('gaming_topup', 'meru_card')),
  status text not null default 'recue' check (status in ('recue', 'en_cours', 'terminee', 'annulee')),

  -- Contact commun
  phone text not null,
  note text,

  -- Champs Gaming Top-Up
  game text,
  package_label text,
  player_id text,

  -- Champs Carte de débit Meru
  full_name text,
  email text,
  country text default 'Haïti',
  card_purpose text,
  consent boolean not null default false,

  -- Prêt pour l'authentification Supabase (optionnel)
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

-- 2. Index de performance pour le tableau de bord Supabase
create index if not exists idx_ayzeno_requests_created_at
  on public.ayzeno_requests (created_at desc);

create index if not exists idx_ayzeno_requests_service_type
  on public.ayzeno_requests (service_type);

create index if not exists idx_ayzeno_requests_user_id
  on public.ayzeno_requests (user_id);

-- 3. Sécurité Row Level Security (RLS) & droits Data API
alter table public.ayzeno_requests enable row level security;

grant usage on schema public to anon, authenticated;
grant insert on table public.ayzeno_requests to anon, authenticated;
grant select on table public.ayzeno_requests to authenticated;

drop policy if exists "Autoriser creation demande publique" on public.ayzeno_requests;
create policy "Autoriser creation demande publique"
  on public.ayzeno_requests
  for insert
  to anon, authenticated
  with check (status = 'recue');

drop policy if exists "Lire uniquement ses propres demandes" on public.ayzeno_requests;
create policy "Lire uniquement ses propres demandes"
  on public.ayzeno_requests
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Fonction RPC sécurisée pour le suivi client par numéro de référence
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
