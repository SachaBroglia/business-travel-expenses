-- A fresh, separate Supabase project only. This is not an upgrade script
-- for an existing database; it contains no production records or credentials.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'manager')),
  created_at timestamptz not null default now()
);

create table public.impostazioni (
  id integer primary key check (id = 1),
  tariffa_km numeric(10,4) not null default 0.40 check (tariffa_km between 0 and 10000),
  colazione_massimale numeric(12,2) not null default 6 check (colazione_massimale between 0 and 1000000000),
  pranzo_massimale numeric(12,2) not null default 15 check (pranzo_massimale between 0 and 1000000000),
  cena_massimale numeric(12,2) not null default 25 check (cena_massimale between 0 and 1000000000),
  hotel_massimale numeric(12,2) check (hotel_massimale between 0 and 1000000000),
  updated_at timestamptz not null default now()
);
insert into public.impostazioni (id) values (1);

create table public.trasferte (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  data_inizio date not null,
  data_fine date,
  destinazione text not null check (length(btrim(destinazione)) > 0),
  cliente_progetto text,
  motivo text,
  note text,
  stato text not null default 'da_elaborare' check (stato in ('da_elaborare', 'approvato')),
  km_partenza numeric(12,2) check (km_partenza between 0 and 1000000000),
  km_arrivo numeric(12,2) check (km_arrivo between 0 and 1000000000),
  km numeric(12,2) not null default 0 check (km between 0 and 1000000000),
  tariffa_km numeric(10,4) not null default 0.40 check (tariffa_km between 0 and 10000),
  pedaggi numeric(12,2) not null default 0 check (pedaggi between 0 and 1000000000),
  parcheggi numeric(12,2) not null default 0 check (parcheggi between 0 and 1000000000),
  colazione_qta integer not null default 0 check (colazione_qta >= 0),
  colazione_massimale numeric(12,2) not null default 6 check (colazione_massimale between 0 and 1000000000),
  colazione_importo numeric(12,2) not null default 0 check (colazione_importo between 0 and 1000000000),
  pranzo_qta integer not null default 0 check (pranzo_qta >= 0),
  pranzo_massimale numeric(12,2) not null default 15 check (pranzo_massimale between 0 and 1000000000),
  pranzo_importo numeric(12,2) not null default 0 check (pranzo_importo between 0 and 1000000000),
  cena_qta integer not null default 0 check (cena_qta >= 0),
  cena_massimale numeric(12,2) not null default 25 check (cena_massimale between 0 and 1000000000),
  cena_importo numeric(12,2) not null default 0 check (cena_importo between 0 and 1000000000),
  notti integer not null default 0 check (notti >= 0),
  hotel_importo numeric(12,2) not null default 0 check (hotel_importo between 0 and 1000000000),
  hotel_massimale numeric(12,2) check (hotel_massimale between 0 and 1000000000),
  extra_importo numeric(12,2) not null default 0 check (extra_importo between 0 and 1000000000),
  extra_descrizione text,
  anticipo numeric(12,2) not null default 0 check (anticipo between 0 and 1000000000),
  created_at timestamptz not null default now(),
  check (data_fine is null or data_fine >= data_inizio),
  check (
    (km_partenza is null and km_arrivo is null)
    or (km_partenza is not null and km_arrivo is not null and km_arrivo >= km_partenza)
  )
);
create index trasferte_user_id_idx on public.trasferte(user_id);
create index trasferte_data_inizio_idx on public.trasferte(data_inizio desc);

-- The authenticated API has read-only access to its own role. Managers are
-- assigned only through trusted administrative SQL, never by a browser.
create or replace function private.is_manager()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_profiles
    where user_id = (select auth.uid()) and role = 'manager'
  );
$$;

create or replace function private.create_user_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.user_profiles (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;
create trigger portfolio_create_user_profile
after insert on auth.users for each row execute function private.create_user_profile();
insert into public.user_profiles (user_id)
select id from auth.users on conflict (user_id) do nothing;

-- Derive the distance in the database; lock the original policy snapshot
-- and all fields of approved trips. UI values are never authoritative.
create or replace function private.enforce_trip()
returns trigger language plpgsql set search_path = ''
as $$
declare
  settings public.impostazioni%rowtype;
begin
  if tg_op = 'INSERT' then
    if new.stato <> 'da_elaborare' then
      raise exception 'Le nuove trasferte devono essere da elaborare';
    end if;
    select * into strict settings from public.impostazioni where id = 1;
    new.tariffa_km := settings.tariffa_km;
    new.colazione_massimale := settings.colazione_massimale;
    new.pranzo_massimale := settings.pranzo_massimale;
    new.cena_massimale := settings.cena_massimale;
    new.hotel_massimale := settings.hotel_massimale;
  else
    if old.stato = 'approvato' then
      raise exception 'Trasferta approvata: non modificabile';
    end if;
    if new.id is distinct from old.id
       or new.user_id is distinct from old.user_id
       or new.created_at is distinct from old.created_at then
      raise exception 'Identità della trasferta non modificabile';
    end if;
    if new.stato is distinct from old.stato and not private.is_manager() then
      raise exception 'Solo i manager possono cambiare lo stato';
    end if;
    new.tariffa_km := old.tariffa_km;
    new.colazione_massimale := old.colazione_massimale;
    new.pranzo_massimale := old.pranzo_massimale;
    new.cena_massimale := old.cena_massimale;
    new.hotel_massimale := old.hotel_massimale;
  end if;
  new.km := coalesce(new.km_arrivo - new.km_partenza, 0);
  return new;
end;
$$;
create trigger portfolio_enforce_trip
before insert or update on public.trasferte
for each row execute function private.enforce_trip();

revoke all on function private.is_manager() from public, anon, authenticated;
grant execute on function private.is_manager() to authenticated;
revoke all on function private.create_user_profile() from public, anon, authenticated;
revoke all on function private.enforce_trip() from public, anon, authenticated;

alter table public.user_profiles enable row level security;
alter table public.impostazioni enable row level security;
alter table public.trasferte enable row level security;

-- Remove implicit Supabase API grants, then grant least-privilege access.
revoke all on public.user_profiles, public.impostazioni, public.trasferte
from public, anon, authenticated;
grant select on public.user_profiles to authenticated;
grant select, update on public.impostazioni to authenticated;
grant select, insert, update on public.trasferte to authenticated;

create policy user_profiles_read_self on public.user_profiles
for select to authenticated using (user_id = (select auth.uid()));

create policy impostazioni_read_authenticated on public.impostazioni
for select to authenticated using (true);
create policy impostazioni_update_manager on public.impostazioni
for update to authenticated using ((select private.is_manager()))
with check ((select private.is_manager()));

create policy trasferte_read_owner_or_manager on public.trasferte
for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_manager()));

create policy trasferte_insert_own on public.trasferte
for insert to authenticated
with check (user_id = (select auth.uid()) and stato = 'da_elaborare');

create policy trasferte_update_pending on public.trasferte
for update to authenticated
using (stato = 'da_elaborare' and
       (user_id = (select auth.uid()) or (select private.is_manager())))
with check (user_id = (select auth.uid()) or (select private.is_manager()));

-- No DELETE grant or policy: approved records cannot be removed through
-- the application. Administrative account deletion is outside this MVP.
commit;
