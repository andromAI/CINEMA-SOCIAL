-- MOVEAN direct trailer sources
-- Run this SQL in the Supabase SQL Editor.
create table if not exists public.admin_trailer_links (
  id uuid primary key default gen_random_uuid(),
  media_id bigint not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  url text not null check (url ~* '^https://'),
  source_type text not null default 'video' check (source_type in ('video','embed')),
  poster_url text,
  is_published boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (media_type, media_id)
);

alter table public.admin_trailer_links enable row level security;

grant select on public.admin_trailer_links to anon, authenticated;
grant insert, update, delete on public.admin_trailer_links to authenticated;

drop policy if exists "Public can read published MOVEAN trailers" on public.admin_trailer_links;
create policy "Public can read published MOVEAN trailers"
on public.admin_trailer_links for select
to anon, authenticated
using (is_published = true);

drop policy if exists "MOVEAN admins manage trailer sources" on public.admin_trailer_links;
create policy "MOVEAN admins manage trailer sources"
on public.admin_trailer_links for all
to authenticated
using (public.is_movean_admin())
with check (public.is_movean_admin());

create index if not exists admin_trailer_links_media_idx
on public.admin_trailer_links (media_type, media_id);

-- Keep existing installations compatible with link and HTML embed trailer sources.
alter table public.admin_trailer_links add column if not exists source_type text not null default 'video' check (source_type in ('video','embed'));
