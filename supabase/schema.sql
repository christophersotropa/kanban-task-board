-- Flow task board — database schema
-- Run this in the Supabase SQL editor (Dashboard → SQL Editor → New query).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- columns: the user's board columns (add, rename, reorder, delete).
-- `is_done` marks a column whose tasks count as completed.
-- `status_key` is the machine name copied into tasks.status (see below).
-- ---------------------------------------------------------------------------
create table if not exists public.columns (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(trim(title)) between 1 and 60),
  color       text not null default '#94a3b8' check (color ~ '^#[0-9a-fA-F]{6}$'),
  position    double precision not null default 0,
  is_done     boolean not null default false,
  status_key  text not null,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create index if not exists columns_user_position_idx on public.columns (user_id, position);

-- A column's status key is a slug of the title it was created with:
-- "To Do" -> todo, "In Progress" -> in_progress, "QA Sign-off" -> qa_sign_off.
-- It is fixed at creation, so renaming a column doesn't rewrite task statuses.
create or replace function public.column_status_key(title text)
returns text
language sql
immutable
as $$
  select case slug when '' then 'column' when 'to_do' then 'todo' else slug end
  from (
    select trim(both '_' from regexp_replace(lower(title), '[^a-z0-9]+', '_', 'g')) as slug
  ) s;
$$;

create or replace function public.set_column_status_key()
returns trigger
language plpgsql
as $$
begin
  new.status_key := public.column_status_key(new.title);
  return new;
end;
$$;

-- Upgrade path: columns created before status_key existed.
alter table public.columns add column if not exists status_key text;
update public.columns set status_key = public.column_status_key(title) where status_key is null;
alter table public.columns alter column status_key set not null;

drop trigger if exists columns_set_status_key on public.columns;
create trigger columns_set_status_key
  before insert on public.columns
  for each row execute function public.set_column_status_key();

alter table public.columns enable row level security;

drop policy if exists "columns: select own" on public.columns;
create policy "columns: select own"
  on public.columns for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "columns: insert own" on public.columns;
create policy "columns: insert own"
  on public.columns for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "columns: update own" on public.columns;
create policy "columns: update own"
  on public.columns for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "columns: delete own" on public.columns;
create policy "columns: delete own"
  on public.columns for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(trim(title)) between 1 and 200),
  description text,
  -- todo | in_progress | in_review | done for the default columns, or the key
  -- of a custom column. Always derived from column_id by a trigger; the app
  -- never writes it.
  status      text not null default 'todo',
  column_id   uuid not null references public.columns (id) on delete cascade,
  -- Manual ordering within a column. Sparse floats: the app picks the midpoint
  -- between neighbours on drop, so a reorder is a single-row update.
  position    double precision not null default 0,
  priority    text not null default 'normal'
              check (priority in ('low', 'normal', 'high')),
  due_date    date,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create index if not exists tasks_user_id_created_at_idx
  on public.tasks (user_id, created_at desc);

-- Upgrade path for databases created before custom columns existed, where
-- tasks had a fixed, hand-written `status` and no `column_id`.
alter table public.tasks add column if not exists position double precision not null default 0;
alter table public.tasks
  add column if not exists column_id uuid references public.columns (id) on delete cascade;

do $$
begin
  -- Only the original layout has `status` alongside a column_id that is still
  -- nullable (it was added just above); migrated databases have it NOT NULL.
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tasks' and column_name = 'status'
  ) and exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tasks' and column_name = 'column_id'
      and is_nullable = 'YES'
  ) then
    -- Give every existing user the four original columns...
    insert into public.columns (user_id, title, color, position, is_done)
    select u.user_id, d.title, d.color, d.position, d.is_done
    from (select distinct user_id from public.tasks) u
    cross join (values
      ('To Do',       '#94a3b8', 1000, false),
      ('In Progress', '#3b82f6', 2000, false),
      ('In Review',   '#f59e0b', 3000, false),
      ('Done',        '#10b981', 4000, true)
    ) as d (title, color, position, is_done)
    where not exists (select 1 from public.columns c where c.user_id = u.user_id);

    -- ...and point each task at the column matching its old status.
    update public.tasks t
    set column_id = c.id
    from public.columns c
    where t.column_id is null
      and c.user_id = t.user_id
      and c.title = case t.status
        when 'in_progress' then 'In Progress'
        when 'in_review'   then 'In Review'
        when 'done'        then 'Done'
        else 'To Do'
      end;

    -- The old column carried a fixed-value check; it is re-created below.
    alter table public.tasks drop column status;
  end if;
end $$;

alter table public.tasks alter column column_id set not null;

-- status mirrors the task's column so the board can have custom columns while
-- every task still carries a plain-text status.
alter table public.tasks add column if not exists status text;

update public.tasks t
set status = c.status_key
from public.columns c
where c.id = t.column_id and t.status is distinct from c.status_key;

alter table public.tasks alter column status set default 'todo';
alter table public.tasks alter column status set not null;

create or replace function public.set_task_status()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  select status_key into new.status from columns where id = new.column_id;
  return new;
end;
$$;

drop trigger if exists tasks_set_status on public.tasks;
create trigger tasks_set_status
  before insert or update on public.tasks
  for each row execute function public.set_task_status();

create index if not exists tasks_column_position_idx
  on public.tasks (column_id, position);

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
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.columns c where c.id = column_id and c.user_id = auth.uid())
  );

drop policy if exists "tasks: update own" on public.tasks;
create policy "tasks: update own"
  on public.tasks for update
  to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.columns c where c.id = column_id and c.user_id = auth.uid())
  );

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

-- ---------------------------------------------------------------------------
-- comments: free-text notes on a task, shown chronologically.
-- ---------------------------------------------------------------------------
create table if not exists public.comments (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  body        text not null check (char_length(trim(body)) between 1 and 2000),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create index if not exists comments_task_id_created_at_idx on public.comments (task_id, created_at);

alter table public.comments enable row level security;

drop policy if exists "comments: select own" on public.comments;
create policy "comments: select own"
  on public.comments for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "comments: insert own" on public.comments;
create policy "comments: insert own"
  on public.comments for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid())
  );

drop policy if exists "comments: delete own" on public.comments;
create policy "comments: delete own"
  on public.comments for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- task_activity: append-only history, written by triggers (never by the app).
-- kind: created | status_changed | title_changed | priority_changed |
--       due_date_changed | description_changed | label_added | label_removed |
--       assignee_added | assignee_removed
-- ---------------------------------------------------------------------------
create table if not exists public.task_activity (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        text not null,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists task_activity_task_id_created_at_idx on public.task_activity (task_id, created_at);

alter table public.task_activity enable row level security;

drop policy if exists "task_activity: select own" on public.task_activity;
create policy "task_activity: select own"
  on public.task_activity for select to authenticated
  using (user_id = auth.uid());
-- No insert/update/delete policies: only the security-definer triggers below write here.

create or replace function public.log_task_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into task_activity (task_id, user_id, kind)
    values (new.id, new.user_id, 'created');
    return null;
  end if;

  -- Column titles are stored (not ids) so history survives renames and deletes.
  if new.column_id is distinct from old.column_id then
    insert into task_activity (task_id, user_id, kind, data)
    values (new.id, new.user_id, 'status_changed', jsonb_build_object(
      'from', (select title from columns where id = old.column_id),
      'to',   (select title from columns where id = new.column_id)));
  end if;
  if new.title is distinct from old.title then
    insert into task_activity (task_id, user_id, kind, data)
    values (new.id, new.user_id, 'title_changed', jsonb_build_object('from', old.title, 'to', new.title));
  end if;
  if new.priority is distinct from old.priority then
    insert into task_activity (task_id, user_id, kind, data)
    values (new.id, new.user_id, 'priority_changed', jsonb_build_object('from', old.priority, 'to', new.priority));
  end if;
  if new.due_date is distinct from old.due_date then
    insert into task_activity (task_id, user_id, kind, data)
    values (new.id, new.user_id, 'due_date_changed', jsonb_build_object('from', old.due_date, 'to', new.due_date));
  end if;
  if new.description is distinct from old.description then
    insert into task_activity (task_id, user_id, kind)
    values (new.id, new.user_id, 'description_changed');
  end if;
  return null;
end;
$$;

drop trigger if exists tasks_log_activity on public.tasks;
create trigger tasks_log_activity
  after insert or update on public.tasks
  for each row execute function public.log_task_activity();

create or replace function public.log_task_label_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  l record;
begin
  if tg_op = 'INSERT' then
    select name, color into l from labels where id = new.label_id;
    insert into task_activity (task_id, user_id, kind, data)
    values (new.task_id, new.user_id, 'label_added', jsonb_build_object('name', l.name, 'color', l.color));
  else
    -- Skip when the task itself is being deleted (cascade); nothing to attach to.
    if not exists (select 1 from tasks where id = old.task_id) then
      return null;
    end if;
    select name, color into l from labels where id = old.label_id;
    insert into task_activity (task_id, user_id, kind, data)
    values (old.task_id, old.user_id, 'label_removed',
            jsonb_build_object('name', coalesce(l.name, 'a label'), 'color', l.color));
  end if;
  return null;
end;
$$;

drop trigger if exists task_labels_log_activity on public.task_labels;
create trigger task_labels_log_activity
  after insert or delete on public.task_labels
  for each row execute function public.log_task_label_activity();

create or replace function public.log_task_assignee_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  m record;
begin
  if tg_op = 'INSERT' then
    select name, color into m from members where id = new.member_id;
    insert into task_activity (task_id, user_id, kind, data)
    values (new.task_id, new.user_id, 'assignee_added', jsonb_build_object('name', m.name, 'color', m.color));
  else
    if not exists (select 1 from tasks where id = old.task_id) then
      return null;
    end if;
    select name, color into m from members where id = old.member_id;
    insert into task_activity (task_id, user_id, kind, data)
    values (old.task_id, old.user_id, 'assignee_removed',
            jsonb_build_object('name', coalesce(m.name, 'a member'), 'color', m.color));
  end if;
  return null;
end;
$$;

drop trigger if exists task_assignees_log_activity on public.task_assignees;
create trigger task_assignees_log_activity
  after insert or delete on public.task_assignees
  for each row execute function public.log_task_assignee_activity();
