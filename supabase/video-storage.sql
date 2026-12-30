-- MOVEAN video storage
-- Public playback URLs; only active MOVEAN admins can upload, replace, or delete files.
insert into storage.buckets (id, name, public)
values ('movean-videos', 'movean-videos', true)
on conflict (id) do update set public = true;

drop policy if exists "MOVEAN admins upload videos" on storage.objects;
create policy "MOVEAN admins upload videos"
on storage.objects for insert to authenticated
with check (bucket_id = 'movean-videos' and public.is_movean_admin());

drop policy if exists "MOVEAN admins read video objects" on storage.objects;
create policy "MOVEAN admins read video objects"
on storage.objects for select to authenticated
using (bucket_id = 'movean-videos' and public.is_movean_admin());

drop policy if exists "MOVEAN admins update videos" on storage.objects;
create policy "MOVEAN admins update videos"
on storage.objects for update to authenticated
using (bucket_id = 'movean-videos' and public.is_movean_admin())
with check (bucket_id = 'movean-videos' and public.is_movean_admin());

drop policy if exists "MOVEAN admins delete videos" on storage.objects;
create policy "MOVEAN admins delete videos"
on storage.objects for delete to authenticated
using (bucket_id = 'movean-videos' and public.is_movean_admin());
