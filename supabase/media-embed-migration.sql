-- MOVEAN: allow admin-managed iframe video embeds.
-- Run once in Supabase SQL Editor.
alter table public.admin_media_links
  add column if not exists source_type text not null default 'video';

alter table public.admin_media_links
  drop constraint if exists admin_media_links_source_type_check;

alter table public.admin_media_links
  add constraint admin_media_links_source_type_check
  check (source_type in ('video', 'embed'));
