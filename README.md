# Flow — Kanban task board

A Kanban board for managing work visually: create tasks, drag them between columns, and open any task to edit it, comment on it and see its history. Every visitor gets a private guest account automatically, with no sign-up.

Built with React 19, TypeScript, Vite, Tailwind CSS v4, [dnd-kit](https://dndkit.com) and [Supabase](https://supabase.com) (Postgres, anonymous auth, Row Level Security). There is no custom backend; the browser talks to Supabase directly.

## Features

- **Board** — four default columns (To Do, In Progress, In Review, Done); add, rename, reorder and delete your own
- **Drag and drop** — move cards between columns, reorder them within a column, drag to a trash target with Undo; works with mouse, touch and keyboard
- **Tasks** — title, description, priority, due date; edit everything in a slide-over panel
- **Team** — add members, assign several to a task, see their avatars on cards
- **Labels** — custom coloured labels, several per task
- **Comments and activity** — a per-task timeline of comments and automatically logged changes
- **Search and filters** — by text, priority, label and assignee
- **Due-date indicators** — overdue and due-soon badges on cards
- **Stats** — total, done and overdue counts with a completion bar
- **Light and dark themes**, responsive down to phone width

## Getting started

You need Node 20 or later and a free Supabase project.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create the database. In the Supabase dashboard, open **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and run it. The script is idempotent, so re-run it whenever the file changes.

3. Enable guest accounts. In the dashboard, go to **Authentication → Sign In / Providers** and turn on **Allow anonymous sign-ins**.

4. Add your keys. Copy `.env.example` to `.env` and fill in both values from **Project Settings → API**:

   ```bash
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```

   Use the public anon key only. Never put the service role key in this file or anywhere in the frontend.

5. Start the dev server:

   ```bash
   npm run dev
   ```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with oxlint |

## Deploying

The app is a static site. On Vercel, Netlify or Cloudflare Pages, set the build command to `npm run build` and the output directory to `dist`, and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables. Vite reads them at build time, so redeploy after changing them.

## Project structure

```
src/
  App.tsx            App shell: session, data hooks, dialogs, toasts
  components/        Board, columns, cards, task panel, toolbar, pickers
  hooks/             Supabase data access (tasks, columns, labels, members, timeline, session)
  lib/               Types, Supabase client, filters, ordering and date helpers
  index.css          Design tokens (light and dark) and animations
supabase/
  schema.sql         Tables, RLS policies and triggers
```

## Data model and security

| Table | Purpose |
| --- | --- |
| `columns` | A user's board columns: title, colour, position, done flag |
| `tasks` | Title, description, status, priority, due date, column, position |
| `labels`, `task_labels` | Custom labels and their link to tasks |
| `members`, `task_assignees` | Team members and their link to tasks |
| `comments` | Comments on a task |
| `task_activity` | Append-only change history |

- Every table has Row Level Security enabled, and every policy limits rows to `user_id = auth.uid()`, so a guest can only read and write their own data.
- `tasks.status` is plain text (`todo`, `in_progress`, `in_review`, `done`, or the key of a custom column). A trigger sets it from the task's column, so it cannot drift from where the card sits.
- `task_activity` has no write policies. Only database triggers add to it, so the history cannot be edited from the client.
- Card and column order are sparse decimal positions; a drop writes the midpoint between its neighbours, so reordering updates a single row.
