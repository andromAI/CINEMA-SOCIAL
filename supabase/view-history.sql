-- MOVEAN viewing history
create table if not exists public.user_view_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_id bigint not null,
  media_type text not null check(media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  vote_average numeric(4,2),
  release_date date,
  overview text,
  viewed_at timestamptz not null default now(),
  unique(user_id,media_id,media_type)
);
create index if not exists user_view_history_user_viewed_idx on public.user_view_history(user_id,viewed_at desc);
alter table public.user_view_history enable row level security;
drop policy if exists "Users read own viewing history" on public.user_view_history;
create policy "Users read own viewing history" on public.user_view_history for select to authenticated using(auth.uid()=user_id);
drop policy if exists "Users add own viewing history" on public.user_view_history;
create policy "Users add own viewing history" on public.user_view_history for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "Users update own viewing history" on public.user_view_history;
create policy "Users update own viewing history" on public.user_view_history for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users delete own viewing history" on public.user_view_history;
create policy "Users delete own viewing history" on public.user_view_history for delete to authenticated using(auth.uid()=user_id);
grant select,insert,update,delete on public.user_view_history to authenticated;
