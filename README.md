# Study Reset

A personal study planner (React 19 + Vite). It helps you collect your backlog, spread it over the days you can really study, run Pomodoro sessions and see your progress. Everything is saved **in your browser** (LocalStorage) — there is no server and no account.

## Features

| Page | What it does |
|---|---|
| Dashboard | Today's plan with time slots, overdue tasks, backlog forecast, real statistics |
| Subjects | Add / edit / delete subjects; manage **lessons** per subject and turn a lesson into a task |
| Tasks | Add / edit / delete / complete tasks, priorities, personal deadlines, search and filters, overdue handling |
| Smart planner | One click distributes pending tasks over available days (priority, deadlines, daily limit, study window), with undo |
| Calendar | Month view, tasks and deadlines per day, **unavailable days** (single days or ranges) |
| Focus room | Pomodoro: focus, short break, long break, cycles, optional link to a task |
| Analytics | Completed tasks, focus time, streak, last-7-days charts, progress per subject |
| Settings | Study hours, daily limit, deadlines, Friday rules, Pomodoro lengths, backup / restore / reset |

## Install and run on Windows

1. Install **Node.js LTS** from https://nodejs.org (version `20.19+` or `22.12+`). Check in PowerShell: `node -v`
2. Open the project folder in VS Code, then open the terminal (`Ctrl + ~`).
3. Install the packages (only the first time, or when `package.json` changes):
   ```powershell
   npm install
   ```
4. Start the app:
   ```powershell
   npm run dev
   ```
   Open the address shown in the terminal (usually http://localhost:5173).

Other commands:

```powershell
npm run build     # production build into /dist
npm run preview   # serve the production build locally
npm test          # run the automated tests (no extra packages needed)
```

> Upgrading from the first version? Keep your browser the same and open the app on the same address (same port). Your old data is read automatically (`study-reset-v1`). To be safe, press **Settings → Download backup** in the old version first.

## How the planner decides

1. Only **available days** are used. A day is unavailable when it is a *protected event* (**19 Dec 2026 — it can never be removed**), a date you added in the calendar, or a Friday that is off (Settings → Fridays: every Friday / every second Friday / none).
2. A day holds at most the **daily limit**, and never more than the **study window** (e.g. 15:00 → 19:00 = 240 min). Tasks get time slots inside that window.
3. Order: tasks with their own deadline in the next 7 days first (earliest first), then by priority (backlog gets a bonus), then by deadline, then oldest first.
4. Each task goes to the first day with enough room **before its target date** (its own deadline, else the backlog deadline for backlog, else the end of the plan). A backlog task that cannot fit before 31 Dec is placed later and marked "after deadline". A task with its own deadline that cannot fit is **not** moved past it — it is listed with the reason.
5. Completed tasks are never moved. Tasks with "pin the date" are never moved. Everything else about a task (title, priority, notes…) is untouched — only the date changes, and you can **undo** the whole distribution.

## Project structure

```
src/
  lib/        pure logic (no React): dates, availability rules, planner, schedule, stats, storage + validation
  state/      reducer, contexts (data, UI/router, toasts, Pomodoro timer)
  components/ shared UI: modal, task row/form, fields, layout, error boundary
  pages/      the 8 pages
  styles.css  design system (light minimal, responsive, reduced-motion aware)
tests/        node:test unit tests for the logic layer
```

## Data and safety

* Saved under the LocalStorage key `study-reset-v1`. Data from the first version is migrated automatically; broken items are repaired or dropped (and you are told).
* If the stored text is corrupt, it is **copied to another key** before starting fresh. A crash shows a recovery screen with "download my data".
* Backups: Settings → Download backup / Restore from file (the file is validated before use).

## Known limits

* Data lives in one browser on one device (use backup / restore to move it).
* The Pomodoro timer pauses if you close the tab (the running session is not saved across reloads).
* No ESLint config is included (no extra dependencies on purpose); `npm test` covers the logic layer.
