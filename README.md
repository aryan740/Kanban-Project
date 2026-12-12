# Synapse

Synapse is a real-time Kanban board for teams to organize and track tasks, built with React and Supabase.

**Live app (sign-in required):** [https://aryan740.github.io/Kanban-Project/](https://aryan740.github.io/Kanban-Project/)

![Synapse Kanban board demo showing a card moving from To Do to In Progress and filtering by High priority](docs/board-demo.gif)

*Local capture with fictional sample tasks: moving a task card from To Do to In Progress and applying the High priority filter.*

## Features

- **Five-column Kanban board:** Track work across `Backlog`, `To Do`, `In Progress`, `Review`, and `Done` with drag-and-drop, touch drag, keyboard arrows (`ArrowLeft` / `ArrowRight`), and quick-move buttons.
- **Team workspaces and roles:** Create a workspace as an `admin` or join via an invite link (`?join=<org_id>`) or organization ID. Admins and managers create, edit, assign, and soft-delete tasks; employees can view their assigned tasks, update status, toggle checklist subtasks, and post comments.
- **Task details, checklists, and comments:** Set titles, descriptions, priority (`low`, `medium`, `high`), due dates, assignees, checklists, and task comments. Each task includes an activity timeline exportable as CSV or JSON.
- **Search, filters, and sorting:** Filter by keyword, priority (`All`, `High`, `Medium`, `Low`), or `My tasks`, and sort columns by newest, priority, or due date.
- **Admin summary and trash recovery:** Admins get live counts for total, in-progress, completed, overdue, and high-priority tasks. Admins and managers can restore soft-deleted tasks or permanently delete them from Workspace Activity & Trash.
- **Live updates and themes:** Uses Supabase Realtime for task changes, activity notifications, and online teammate presence, with Light, Dark, and System theme modes.

## Tech Stack

- **Frontend:** React 19, Vite 7, Tailwind CSS v4, Lucide React
- **Backend & Auth:** Supabase (`@supabase/supabase-js` for email/password Auth, PostgreSQL, and Realtime)
- **Deployment:** GitHub Pages (`gh-pages`)

## Local Setup

1. **Clone and install dependencies**

   ```bash
   git clone https://github.com/aryan740/Kanban-Project.git
   cd Kanban-Project
   npm install
   ```

2. **Add Supabase credentials**

   Create a `.env.local` file in the project root:

   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

   The app expects Supabase tables `organizations`, `profiles`, `tasks`, and `task_logs` with appropriate Row Level Security policies and Realtime enabled.

3. **Start the development server**

   ```bash
   npm run dev
   ```

4. **Available scripts**

   - `npm run dev` — start the Vite development server
   - `npm run lint` — run ESLint
   - `npm run build` — build the production bundle into `dist/`
   - `npm run preview` — preview the production build locally
   - `npm run deploy` — build and publish `dist/` to the `gh-pages` branch
