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

-- ---------------------------------------------------------------------------
-- labels: user-defined tags (e.g. "Bug", "Design"), each with a color.
-- ---------------------------------------------------------------------------
create table if not exists public.labels (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(trim(name)) between 1 and 40),
  color       text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, name)
);

alter table public.labels enable row level security;

drop policy if exists "labels: select own" on public.labels;
create policy "labels: select own"
  on public.labels for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "labels: insert own" on public.labels;
create policy "labels: insert own"
  on public.labels for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "labels: update own" on public.labels;
create policy "labels: update own"
  on public.labels for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "labels: delete own" on public.labels;
create policy "labels: delete own"
  on public.labels for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- task_labels: many-to-many between tasks and labels.
-- ---------------------------------------------------------------------------
create table if not exists public.task_labels (
  task_id   uuid not null references public.tasks (id) on delete cascade,
  label_id  uuid not null references public.labels (id) on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (task_id, label_id)
);

create index if not exists task_labels_label_id_idx on public.task_labels (label_id);

alter table public.task_labels enable row level security;

drop policy if exists "task_labels: select own" on public.task_labels;
create policy "task_labels: select own"
  on public.task_labels for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "task_labels: insert own" on public.task_labels;
create policy "task_labels: insert own"
  on public.task_labels for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.tasks  t where t.id = task_id  and t.user_id = auth.uid())
    and exists (select 1 from public.labels l where l.id = label_id and l.user_id = auth.uid())
  );

drop policy if exists "task_labels: delete own" on public.task_labels;
create policy "task_labels: delete own"
  on public.task_labels for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- members: the user's small "team" (name + avatar color). Not auth users —
-- just people the guest wants to assign work to.
-- ---------------------------------------------------------------------------
create table if not exists public.members (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(trim(name)) between 1 and 60),
  color       text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

alter table public.members enable row level security;

drop policy if exists "members: select own" on public.members;
create policy "members: select own"
  on public.members for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "members: insert own" on public.members;
create policy "members: insert own"
  on public.members for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "members: update own" on public.members;
create policy "members: update own"
  on public.members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "members: delete own" on public.members;
create policy "members: delete own"
  on public.members for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- task_assignees: many-to-many between tasks and members.
-- ---------------------------------------------------------------------------
create table if not exists public.task_assignees (
  task_id    uuid not null references public.tasks (id) on delete cascade,
  member_id  uuid not null references public.members (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (task_id, member_id)
);

create index if not exists task_assignees_member_id_idx on public.task_assignees (member_id);

alter table public.task_assignees enable row level security;

drop policy if exists "task_assignees: select own" on public.task_assignees;
create policy "task_assignees: select own"
  on public.task_assignees for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "task_assignees: insert own" on public.task_assignees;
create policy "task_assignees: insert own"
  on public.task_assignees for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.tasks   t where t.id = task_id   and t.user_id = auth.uid())
    and exists (select 1 from public.members m where m.id = member_id and m.user_id = auth.uid())
  );

drop policy if exists "task_assignees: delete own" on public.task_assignees;
create policy "task_assignees: delete own"
  on public.task_assignees for delete to authenticated
  using (user_id = auth.uid());
