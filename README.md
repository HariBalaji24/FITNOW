# FitNow

A fitness companion web app. It builds a weekly workout plan and meal plan from a short questionnaire, tells you what to do **today**, tracks your progress, and lets you train with friends in groups. An AI coach answers questions and proposes changes to your plan, which you approve before anything is saved.

## Features

**Daily use**
- **Today** (first link in the navbar): today's workout and estimated time, weekly progress, streak and XP, next meal, a coach message, and one main button to start. Quick adjustments change today only: 10 minutes, sore, training at home, missing equipment, or a recovery day. Your weekly plan is never edited by them.
- **Workouts:** a seven-day plan, with day 1 as Monday. Tick exercises, log sets, use the rest timer and session stopwatch, and add or remove exercises on any day.
- **Plan builder and review:** build your own week, or have the AI review any plan for gaps and imbalance.
- **Diet:** a seven-day meal plan with calories, built from your diet type, allergies and goal. A food catalogue backs meal substitutions.
- **Progress and Rewards:** charts, personal records, body measurements and photos, streaks that survive one rest day, XP, levels and badges.

**AI coach**
- Knows your plan, today's workout, logged sets, meals and plan review.
- Asks before it changes anything. Every proposed change (shorten a workout, swap an exercise, travel workout, swap a meal) is shown as a before-and-after card, and every applied change can be undone.

**Groups**
- Invite friends with a 6-character code or link. Everyone sees finished workouts, nothing else, and each member chooses whether to share.
- Weekly leaderboard by training days, streak or most improved, with a podium.
- Challenges (together or everyone) that award bonus XP and a Team player badge.
- Activity feed with 💪 🔥 👏 cheers, shared workouts members can copy into their own plan, and a group plan members can follow and later restore from.
- An AI weekly recap with a suggested next challenge. If the AI is busy it falls back to a recap built straight from the numbers.
- Mute a group to hide its new-activity count.

## Tech stack

| Part | Built with |
|---|---|
| Frontend | React 19, Vite (rolldown), React Router 7, TanStack Query, Tailwind CSS 4, Framer Motion |
| Backend | Node.js (ES modules), Express 5, Helmet, express-rate-limit |
| Database | PostgreSQL on [Neon](https://neon.tech), through the serverless driver |
| Auth | Email and password (bcrypt) and Google sign-in, with signed JWTs |
| AI | OpenRouter, trying free models in order of preference |
| Email | Optional reminders through SMTP (Nodemailer) |

## Project layout

```
backend/
  index.js, app.js        server start and app setup (security, CORS, limits)
  config.js               environment checks (fails fast without a secret)
  routes/                 all API routes
  controller/             auth, workouts, diet, plans, habits, groups, today, AI coach
  middleware/             login checks and rate limits
  utils/
    ai/                   free-model client, cache, reply parser
    coach/                AI coach memory, retrieval, context and actions
    diet/                 food rules, substitution, daily meal builder, targets
    workout/              plan review and today adjustments
    grouplogic.js, time.js, reminders.js, googleconfig.js
  database/               schema.sql, init.js, food catalogue and seed
  test/                   unit and API tests
frontend/
  src/
    App.jsx, main.jsx     app shell and routes
    pages/                one file per route (Today, Workouts, Diet, Groups, ...)
    components/           shared pieces, plus a folder per feature
    lib/                  plain helpers: exercises, plan, photos, questions, query cache
    context/              signed-in user state
    assets/               photos (credits in assets/photos/CREDITS.md)
  public/                 favicon
```

## Getting started

You need Node.js 22 or newer, a free Neon database, and an OpenRouter API key. A Google OAuth client is needed for Google sign-in.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env      # then fill in the values below
npm run db:init           # creates the tables (safe to run again)
npm run dev               # http://localhost:3000
```

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `JWT_SECRET` | Long random string, 16+ characters. The server will not start without it |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in |
| `API_KEY` | OpenRouter key, used for plans, the coach and group recaps |
| `ALLOWED_ORIGINS` | Optional. Comma-separated list of frontend origins allowed by CORS. Defaults to `http://localhost:5173` and the production site |
| `SMTP_*`, `SITE_URL` | Optional. Leave `SMTP_HOST` empty to switch email reminders off |
| `AI_DEBUG` | Optional. Set to `1` to print full AI replies in the console |

`db:init` only adds what is missing, so it is also how you pick up new tables after pulling an update.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev               # http://localhost:5173
```

| Variable | What it is |
|---|---|
| `VITE_API_URL` | Backend address. Defaults to `http://localhost:3000` |
| `VITE_GOOGLE_CLIENT_ID` | The same Google client ID as the backend |

If you run the frontend on a port other than 5173, add that origin to `ALLOWED_ORIGINS` in the backend `.env`.

## Scripts

| Where | Command | Does |
|---|---|---|
| backend | `npm run dev` | Start with auto-reload |
| backend | `npm start` | Start normally |
| backend | `npm run db:init` | Create or update the database tables |
| backend | `npm test` | Run the backend tests |
| frontend | `npm run dev` | Start the dev server |
| frontend | `npm run build` | Production build into `dist/` |
| frontend | `npm run lint` | Lint the code |

## Good to know

- **Time zone:** "today" and "this week" are worked out in Indian Standard Time (`Asia/Kolkata`) for everyone, in both the server and the app. Weeks start on Monday.
- **Privacy:** the group pages only ever return first names and workout counts. Profile and health details never leave the server, and members who switch sharing off are left out of rankings, challenges and recaps.
- **Google sign-in wins:** sign-up does not verify emails, so the first Google sign-in on an account removes its password and ends its older sessions.
- **AI cost:** AI routes are rate limited per user (30 an hour). Plans and recaps are cached, and the recap works without the AI.
- **Plan edits:** ticks are saved by exercise position, so swapping a plan on a day you have already trained today is blocked until tomorrow.
