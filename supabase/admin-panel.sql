-- MOVEAN Super Admin schema
-- Run in Supabase SQL Editor after the existing MOVEAN schema.
create table if not exists public.site_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.admin_media_links (
  id uuid primary key default gen_random_uuid(),
  media_id bigint not null,
  media_type text not null check(media_type in ('movie','tv')),
  title text not null,
  url text not null check(url ~* '^https?://'),
  poster_url text,
  is_featured boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(media_type,media_id)
);
create table if not exists public.site_settings (
  key text primary key,
  value text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists public.admin_audit_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users(id) on delete set null,
  admin_email text,
  action text not null,
  entity text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists is_suspended boolean not null default false;
alter table public.admin_media_links add column if not exists source_type text not null default 'video' check (source_type in ('video','embed'));

create index if not exists admin_media_featured_idx on public.admin_media_links(is_featured,created_at desc);
create index if not exists admin_audit_created_idx on public.admin_audit_logs(created_at desc);

create or replace function public.is_movean_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.site_admins a where a.user_id=auth.uid() and a.is_active); $$;
revoke all on function public.is_movean_admin() from public;
grant execute on function public.is_movean_admin() to authenticated;

alter table public.site_admins enable row level security;
alter table public.admin_media_links enable row level security;
alter table public.site_settings enable row level security;
alter table public.admin_audit_logs enable row level security;
grant select on public.admin_media_links to anon,authenticated;
grant insert,update,delete on public.admin_media_links to authenticated;
grant select,insert,update,delete on public.site_admins to authenticated;
grant select,insert,update,delete on public.admin_audit_logs to authenticated;
drop policy if exists "Admins read admin list" on public.site_admins;
create policy "Admins read admin list" on public.site_admins for select to authenticated using (public.is_movean_admin());
drop policy if exists "Admins manage media links" on public.admin_media_links;
create policy "Admins manage media links" on public.admin_media_links for all to authenticated using(public.is_movean_admin()) with check(public.is_movean_admin());
drop policy if exists "Public reads featured media links" on public.admin_media_links;
create policy "Public reads featured media links" on public.admin_media_links for select to anon,authenticated using(is_featured=true);
drop policy if exists "Public reads homepage announcement" on public.site_settings;
create policy "Public reads homepage announcement" on public.site_settings for select to anon,authenticated using(key in ('announcement','homepage_banner_title','homepage_banner_body','homepage_banner_url'));
grant select on public.site_settings to anon,authenticated;
grant insert,update,delete on public.site_settings to authenticated;
drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings for all to authenticated using(public.is_movean_admin()) with check(public.is_movean_admin());
drop policy if exists "Admins manage audit logs" on public.admin_audit_logs;
create policy "Admins manage audit logs" on public.admin_audit_logs for all to authenticated using(public.is_movean_admin()) with check(public.is_movean_admin());

drop policy if exists "Admins manage all profiles" on public.profiles;
create policy "Admins manage all profiles" on public.profiles for all to authenticated using(public.is_movean_admin()) with check(public.is_movean_admin());
drop policy if exists "Admins moderate comments" on public.movie_comments;
create policy "Admins moderate comments" on public.movie_comments for all to authenticated using(public.is_movean_admin()) with check(public.is_movean_admin());

-- Bootstrap both administrators. The second account must have signed in to MOVEAN at least once.
insert into public.site_admins(user_id,email)
select id,lower(email) from auth.users where lower(email)='shabestaniarmia23@gmail.com'
on conflict(user_id) do update set email=excluded.email,is_active=true;
insert into public.site_admins(user_id,email)
select id,lower(email) from auth.users where lower(email)='akamehsanian91@gmail.com'
on conflict(user_id) do update set email=excluded.email,is_active=true;


-- Super Admin directory management (RPCs keep auth.users private).
create or replace function public.movean_add_admin(target_email text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare target_id uuid;
begin
  if not public.is_movean_admin() then raise exception 'Administrator permission required'; end if;
  select id into target_id from auth.users where lower(email)=lower(trim(target_email)) limit 1;
  if target_id is null then raise exception 'This email has not created a MOVEAN account yet'; end if;
  insert into public.site_admins(user_id,email,is_active)
  select target_id,lower(trim(target_email)),true
  on conflict(user_id) do update set email=excluded.email,is_active=true;
end;
$$;

create or replace function public.movean_remove_admin(target_email text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare target_id uuid;
declare active_count integer;
begin
  if not public.is_movean_admin() then raise exception 'Administrator permission required'; end if;
  select user_id into target_id from public.site_admins where lower(email)=lower(trim(target_email)) and is_active;
  if target_id is null then raise exception 'Active administrator not found'; end if;
  select count(*) into active_count from public.site_admins where is_active;
  if active_count <= 1 then raise exception 'At least one active administrator must remain'; end if;
  if target_id = auth.uid() then raise exception 'You cannot revoke your own access here'; end if;
  update public.site_admins set is_active=false where user_id=target_id;
end;
$$;
revoke all on function public.movean_add_admin(text) from public;
revoke all on function public.movean_remove_admin(text) from public;
grant execute on function public.movean_add_admin(text) to authenticated;
grant execute on function public.movean_remove_admin(text) to authenticated;


-- Reports and editable catalog categories for the MOVEAN control center.
create table if not exists public.content_reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid references auth.users(id) on delete set null,
 target_type text not null check(target_type in ('comment','profile','media','other')),
 target_id text not null,
 reason text not null,
 details text not null default '',
 status text not null default 'open' check(status in ('open','reviewing','resolved','dismissed')),
 created_at timestamptz not null default now(),
 resolved_at timestamptz
);
create index if not exists content_reports_status_created_idx on public.content_reports(status,created_at desc);
alter table public.content_reports enable row level security;
grant select,insert,update,delete on public.content_reports to authenticated;
drop policy if exists "Admins manage content reports" on public.content_reports;
create policy "Admins manage content reports" on public.content_reports for all to authenticated using(public.is_movean_admin()) with check(public.is_movean_admin());
drop policy if exists "Members submit content reports" on public.content_reports;
create policy "Members submit content reports" on public.content_reports for insert to authenticated with check(reporter_id=auth.uid());

create table if not exists public.site_categories (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 slug text not null unique,
 sort_order integer not null default 0,
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.site_categories enable row level security;
grant select on public.site_categories to anon,authenticated;
grant insert,update,delete on public.site_categories to authenticated;
drop policy if exists "Public reads active categories" on public.site_categories;
create policy "Public reads active categories" on public.site_categories for select to anon,authenticated using(is_active=true);
drop policy if exists "Admins manage categories" on public.site_categories;
create policy "Admins manage categories" on public.site_categories for all to authenticated using(public.is_movean_admin()) with check(public.is_movean_admin());
