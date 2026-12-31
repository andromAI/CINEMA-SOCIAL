-- MOVEAN social network foundation. Run once in Supabase SQL Editor.
create table if not exists public.social_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null default 'Cinema member',
  bio text not null default '',
  avatar_url text,
  cover_url text,
  location text not null default '',
  website text not null default '',
  favorite_genres text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.movean_make_username(raw text, user_id uuid)
returns text language sql immutable as $$
  select coalesce(nullif(regexp_replace(lower(coalesce(raw,'')), '[^a-z0-9_]+', '', 'g'), ''), 'member')
    || '_' || substr(replace(user_id::text,'-',''),1,6);
$$;

create or replace function public.movean_create_social_profile()
returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
  insert into public.social_profiles(id,username,display_name,avatar_url)
  values (
    new.id,
    public.movean_make_username(coalesce(new.raw_user_meta_data->>'user_name', split_part(coalesce(new.email,''),'@',1)),new.id),
    coalesce(nullif(new.raw_user_meta_data->>'full_name',''),nullif(new.raw_user_meta_data->>'name',''),nullif(split_part(coalesce(new.email,''),'@',1),''),'Cinema member'),
    coalesce(new.raw_user_meta_data->>'avatar_url',new.raw_user_meta_data->>'picture')
  ) on conflict(id) do nothing;
  return new;
end $$;

drop trigger if exists movean_auth_social_profile on auth.users;
create trigger movean_auth_social_profile after insert on auth.users
for each row execute function public.movean_create_social_profile();

insert into public.social_profiles(id,username,display_name,avatar_url)
select u.id,
       public.movean_make_username(coalesce(u.raw_user_meta_data->>'user_name',split_part(coalesce(u.email,''),'@',1)),u.id),
       coalesce(nullif(p.display_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(split_part(coalesce(u.email,''),'@',1),''),'Cinema member'),
       coalesce(p.avatar_url,u.raw_user_meta_data->>'avatar_url',u.raw_user_meta_data->>'picture')
from auth.users u left join public.profiles p on p.id=u.id
on conflict(id) do nothing;

create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '',
  media_url text,
  media_path text,
  media_kind text check(media_kind in ('image','video')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint social_posts_content check(length(trim(body)) > 0 or media_url is not null)
);
create index if not exists social_posts_created_idx on public.social_posts(created_at desc);

create table if not exists public.social_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(follower_id,following_id),
  constraint social_no_self_follow check(follower_id <> following_id)
);
create index if not exists social_follows_following_idx on public.social_follows(following_id);

create table if not exists public.social_post_likes (
  post_id uuid not null references public.social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
create table if not exists public.social_post_saves (
  post_id uuid not null references public.social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
create table if not exists public.social_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check(length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists social_post_comments_idx on public.social_post_comments(post_id,created_at);

create table if not exists public.social_stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_url text not null,
  media_path text not null,
  media_kind text not null check(media_kind in ('image','video')),
  caption text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '24 hours'),
  constraint social_story_lifetime check(expires_at <= created_at + interval '24 hours 1 minute')
);
create index if not exists social_stories_active_idx on public.social_stories(expires_at desc);

create table if not exists public.social_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check(length(trim(title)) between 1 and 70),
  description text not null default '',
  items jsonb not null default '[]'::jsonb check(jsonb_typeof(items)='array' and jsonb_array_length(items)<=40),
  created_at timestamptz not null default now()
);
create index if not exists social_lists_created_idx on public.social_lists(created_at desc);

alter table public.social_lists enable row level security;
alter table public.social_profiles enable row level security;
alter table public.social_posts enable row level security;
alter table public.social_follows enable row level security;
alter table public.social_post_likes enable row level security;
alter table public.social_post_saves enable row level security;
alter table public.social_post_comments enable row level security;
alter table public.social_stories enable row level security;

drop policy if exists "Members read shared lists" on public.social_lists;
create policy "Members read shared lists" on public.social_lists for select to authenticated using(true);
drop policy if exists "Users share own lists" on public.social_lists;
create policy "Users share own lists" on public.social_lists for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "Users delete own shared lists" on public.social_lists;
create policy "Users delete own shared lists" on public.social_lists for delete to authenticated using(auth.uid()=user_id);

drop policy if exists "Social profiles visible to members" on public.social_profiles;
create policy "Social profiles visible to members" on public.social_profiles for select to authenticated using(true);
drop policy if exists "Users create own social profile" on public.social_profiles;
create policy "Users create own social profile" on public.social_profiles for insert to authenticated with check(auth.uid()=id);
drop policy if exists "Users update own social profile" on public.social_profiles;
create policy "Users update own social profile" on public.social_profiles for update to authenticated using(auth.uid()=id) with check(auth.uid()=id);

drop policy if exists "Members read social posts" on public.social_posts;
create policy "Members read social posts" on public.social_posts for select to authenticated using(true);
drop policy if exists "Users publish own posts" on public.social_posts;
create policy "Users publish own posts" on public.social_posts for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "Users edit own posts" on public.social_posts;
create policy "Users edit own posts" on public.social_posts for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users delete own posts" on public.social_posts;
create policy "Users delete own posts" on public.social_posts for delete to authenticated using(auth.uid()=user_id);

drop policy if exists "Members read follows" on public.social_follows;
create policy "Members read follows" on public.social_follows for select to authenticated using(true);
drop policy if exists "Users follow from own account" on public.social_follows;
create policy "Users follow from own account" on public.social_follows for insert to authenticated with check(auth.uid()=follower_id and follower_id<>following_id);
drop policy if exists "Users unfollow from own account" on public.social_follows;
create policy "Users unfollow from own account" on public.social_follows for delete to authenticated using(auth.uid()=follower_id);

drop policy if exists "Members read post likes" on public.social_post_likes;
create policy "Members read post likes" on public.social_post_likes for select to authenticated using(true);
drop policy if exists "Users like as themselves" on public.social_post_likes;
create policy "Users like as themselves" on public.social_post_likes for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "Users remove own likes" on public.social_post_likes;
create policy "Users remove own likes" on public.social_post_likes for delete to authenticated using(auth.uid()=user_id);

drop policy if exists "Users read own saved posts" on public.social_post_saves;
create policy "Users read own saved posts" on public.social_post_saves for select to authenticated using(auth.uid()=user_id);
drop policy if exists "Users save own posts" on public.social_post_saves;
create policy "Users save own posts" on public.social_post_saves for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "Users unsave own posts" on public.social_post_saves;
create policy "Users unsave own posts" on public.social_post_saves for delete to authenticated using(auth.uid()=user_id);

drop policy if exists "Members read post comments" on public.social_post_comments;
create policy "Members read post comments" on public.social_post_comments for select to authenticated using(true);
drop policy if exists "Users comment as themselves" on public.social_post_comments;
create policy "Users comment as themselves" on public.social_post_comments for insert to authenticated with check(auth.uid()=user_id);
drop policy if exists "Users edit own post comments" on public.social_post_comments;
create policy "Users edit own post comments" on public.social_post_comments for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users delete own post comments" on public.social_post_comments;
create policy "Users delete own post comments" on public.social_post_comments for delete to authenticated using(auth.uid()=user_id);

drop policy if exists "Members read active stories" on public.social_stories;
create policy "Members read active stories" on public.social_stories for select to authenticated using(expires_at>now());
drop policy if exists "Users publish own stories" on public.social_stories;
create policy "Users publish own stories" on public.social_stories for insert to authenticated with check(auth.uid()=user_id and expires_at<=now()+interval '24 hours 1 minute' and expires_at>now());
drop policy if exists "Users delete own stories" on public.social_stories;
create policy "Users delete own stories" on public.social_stories for delete to authenticated using(auth.uid()=user_id);

grant select,insert,update on public.social_profiles to authenticated;
grant select,insert,delete on public.social_lists to authenticated;
grant select,insert,update,delete on public.social_posts to authenticated;
grant select,insert,delete on public.social_follows to authenticated;
grant select,insert,delete on public.social_post_likes to authenticated;
grant select,insert,delete on public.social_post_saves to authenticated;
grant select,insert,update,delete on public.social_post_comments to authenticated;
grant select,insert,delete on public.social_stories to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('community-media','community-media',true,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set public=true,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Members can view community media" on storage.objects;
create policy "Members can view community media" on storage.objects for select to authenticated using(bucket_id='community-media');
drop policy if exists "Users update own community media" on storage.objects;
create policy "Users update own community media" on storage.objects for update to authenticated using(bucket_id='community-media' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='community-media' and (storage.foldername(name))[1]=auth.uid()::text);

do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_lists') then alter publication supabase_realtime add table public.social_lists; end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_posts') then alter publication supabase_realtime add table public.social_posts; end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_stories') then alter publication supabase_realtime add table public.social_stories; end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_post_likes') then alter publication supabase_realtime add table public.social_post_likes; end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_post_comments') then alter publication supabase_realtime add table public.social_post_comments; end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_follows') then alter publication supabase_realtime add table public.social_follows; end if;
  end if;
end $$;
