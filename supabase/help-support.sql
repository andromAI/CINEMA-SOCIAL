-- MOVEAN Help Center and Support Inbox
create table if not exists public.support_tickets (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 user_email text not null default '',
 category text not null default 'Other',
 subject text not null,
 details text not null,
 priority text not null default 'normal' check(priority in ('normal','high')),
 status text not null default 'open' check(status in ('open','reviewing','resolved','closed')),
 admin_note text not null default '',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 resolved_at timestamptz
);
create index if not exists support_tickets_status_created_idx on public.support_tickets(status,created_at desc);
create index if not exists support_tickets_user_created_idx on public.support_tickets(user_id,created_at desc);
alter table public.support_tickets enable row level security;
grant select,insert,update on public.support_tickets to authenticated;
drop policy if exists "Members submit support tickets" on public.support_tickets;
create policy "Members submit support tickets" on public.support_tickets for insert to authenticated
 with check(user_id=auth.uid());
drop policy if exists "Members read own support tickets" on public.support_tickets;
create policy "Members read own support tickets" on public.support_tickets for select to authenticated
 using(user_id=auth.uid() or public.is_movean_admin());
drop policy if exists "Admins update support tickets" on public.support_tickets;
create policy "Admins update support tickets" on public.support_tickets for update to authenticated
 using(public.is_movean_admin()) with check(public.is_movean_admin());
