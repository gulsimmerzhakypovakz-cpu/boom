-- =====================================================================
-- Скрипт для Supabase: вставьте целиком в SQL Editor и нажмите Run.
-- Создаёт таблицы, права доступа и журнал изменений.
-- =====================================================================

-- Пользователи сайта: к какой области привязан, администратор ли
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  full_name text,
  region text,
  is_admin boolean not null default false
);

-- Текущие данные по каждой области
create table if not exists public.region_data (
  region text primary key,
  dairy integer not null default 0 check (dairy >= 0),
  feedlot integer not null default 0 check (feedlot >= 0),
  poultry integer not null default 0 check (poultry >= 0),
  person text,
  phone text,
  comment text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users on delete set null,
  updated_by_email text
);

-- Журнал всех обновлений (заполняется автоматически)
create table if not exists public.region_log (
  id bigint generated always as identity primary key,
  region text not null,
  dairy integer,
  feedlot integer,
  poultry integer,
  person text,
  phone text,
  comment text,
  at timestamptz not null default now(),
  by uuid,
  by_email text
);

-- Вспомогательные функции
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.my_region() returns text
language sql stable security definer set search_path = public as $$
  select region from public.profiles where id = auth.uid()
$$;

-- Новый пользователь -> строка в profiles
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- первый зарегистрированный пользователь автоматически становится администратором
  insert into public.profiles (id, email, is_admin)
  values (new.id, new.email, not exists (select 1 from public.profiles where is_admin))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, email)
  select id, email from auth.users on conflict (id) do nothing;

-- При сохранении данных: ставим дату, автора и пишем в журнал
create or replace function public.stamp_region_data() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  new.updated_by_email := auth.jwt() ->> 'email';
  insert into public.region_log (region, dairy, feedlot, poultry, person, phone, comment, by, by_email)
  values (new.region, new.dairy, new.feedlot, new.poultry, new.person, new.phone, new.comment, new.updated_by, new.updated_by_email);
  return new;
end $$;

drop trigger if exists region_data_stamp on public.region_data;
create trigger region_data_stamp before insert or update on public.region_data
  for each row execute function public.stamp_region_data();

-- Права доступа (Row Level Security)
alter table public.profiles enable row level security;
alter table public.region_data enable row level security;
alter table public.region_log enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "data read" on public.region_data;
create policy "data read" on public.region_data for select to authenticated
  using (public.is_admin() or region = public.my_region());
drop policy if exists "data insert" on public.region_data;
create policy "data insert" on public.region_data for insert to authenticated
  with check (public.is_admin() or region = public.my_region());
drop policy if exists "data update" on public.region_data;
create policy "data update" on public.region_data for update to authenticated
  using (public.is_admin() or region = public.my_region())
  with check (public.is_admin() or region = public.my_region());

drop policy if exists "log read" on public.region_log;
create policy "log read" on public.region_log for select to authenticated
  using (public.is_admin() or region = public.my_region());

-- Доступ к таблицам для вошедших пользователей (в новых проектах он закрыт по умолчанию)
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.region_data to authenticated;
grant select on public.region_log to authenticated;

-- =====================================================================
-- ПОСЛЕДНИЙ ШАГ (выполнить отдельно, после того как вы создали себе
-- пользователя в Authentication -> Users): сделать себя администратором.
-- Замените адрес на свой email и нажмите Run:
--
--   update public.profiles set is_admin = true where email = 'ваш@email.kz';
-- =====================================================================

-- =====================================================================
-- Регистрация на сайте: сотрудник сам выбирает область при регистрации,
-- администратор подтверждает заявку во вкладке «Пользователи».
-- =====================================================================
alter table public.profiles add column if not exists requested_region text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists created_at timestamptz not null default now();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  -- первый пользователь автоматически становится администратором;
  -- область из регистрации сохраняется как заявка (requested_region), доступ даёт администратор
  insert into public.profiles (id, email, full_name, phone, requested_region, is_admin)
  values (new.id, new.email,
          left(nullif(trim(m ->> 'full_name'), ''), 120),
          left(nullif(trim(m ->> 'phone'), ''), 40),
          left(nullif(trim(m ->> 'region'), ''), 40),
          not exists (select 1 from public.profiles where is_admin))
  on conflict (id) do nothing;
  return new;
end $$;

-- =====================================================================
-- Роль «Руководство»: видит весь свод, но ничего не меняет.
-- Учётные записи user01..user21 созданы отдельно (пароли в репозиторий не кладём).
-- =====================================================================
alter table public.profiles add column if not exists is_viewer boolean not null default false;

create or replace function public.can_view_all() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin or is_viewer from public.profiles where id = auth.uid()), false)
$$;
revoke execute on function public.can_view_all() from public, anon;
grant execute on function public.can_view_all() to authenticated;

drop policy if exists "data read" on public.region_data;
create policy "data read" on public.region_data for select to authenticated
  using (public.can_view_all() or region = public.my_region());
drop policy if exists "log read" on public.region_log;
create policy "log read" on public.region_log for select to authenticated
  using (public.can_view_all() or region = public.my_region());

-- =====================================================================
-- Хозяйства по районам (вводят области). Итоги МТФ/откорм/ПФ считаются
-- на сайте по этому списку; журнал изменений — farm_log (заполняется триггером).
-- Полный текст миграции: farms_by_district (применена в проекте Supabase).
-- =====================================================================
-- create table public.farms (id, region, district, kind dairy|feedlot|poultry, name,
--   bin 12 цифр, capacity, status active|building|idle, commissioned date,
--   person, phone, created_at, updated_at, updated_by, updated_by_email);
-- RLS: чтение — админ/руководство или своя область; запись — админ или своя область.
-- Миграция farms_capacity_fields: capacity -> heads (поголовье, голов);
-- tons (мощность, тонн в год: молоко для МТФ, мясо для откорма и мясных ПФ);
-- eggs (мощность яичных ПФ, штук в год); direction (egg|meat, только для ПФ).
