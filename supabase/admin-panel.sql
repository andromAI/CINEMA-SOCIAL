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
create policy "Public reads homepage announcement" on public.site_settings for select to anon,authenticated using(key='announcement');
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

-- Bootstrap the first administrator. Add the second admin after their email is confirmed.
insert into public.site_admins(user_id,email)
select id,lower(email) from auth.users where lower(email)='shabestaniarmia23@gmail.com'
on conflict(user_id) do update set email=excluded.email,is_active=true;
