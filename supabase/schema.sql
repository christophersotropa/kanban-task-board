-- Flow task board — database schema
-- Run this in the Supabase SQL editor (Dashboard → SQL Editor → New query).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(trim(title)) between 1 and 200),
  description text,
  status      text not null default 'todo'
              check (status in ('todo', 'in_progress', 'in_review', 'done')),
  priority    text not null default 'normal'
              check (priority in ('low', 'normal', 'high')),
  due_date    date,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create index if not exists tasks_user_id_created_at_idx
  on public.tasks (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security: each (guest) user can only touch their own rows.
-- ---------------------------------------------------------------------------
alter table public.tasks enable row level security;

drop policy if exists "tasks: select own" on public.tasks;
create policy "tasks: select own"
  on public.tasks for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "tasks: insert own" on public.tasks;
create policy "tasks: insert own"
  on public.tasks for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "tasks: update own" on public.tasks;
create policy "tasks: update own"
  on public.tasks for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "tasks: delete own" on public.tasks;
create policy "tasks: delete own"
  on public.tasks for delete
  to authenticated
  using (user_id = auth.uid());
