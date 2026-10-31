# CareerPilot AI

An AI-powered career guidance and learning-roadmap platform for students and career starters, built on the MERN stack (MongoDB, Express, React, Node.js).

Students describe their background and goals, and CareerPilot AI helps them:

- discover suitable technology careers, with the reasoning shown;
- follow a week-by-week roadmap that adapts as they progress;
- see skill gaps, get project ideas, and find curated learning resources;
- practise interviews, review a resume or portfolio, and check internship readiness;
- track study time, streaks and achievements.

> **Honesty by design.** AI output is labelled, timelines are estimates, self-reported skills are kept separate from skills that were practised or assessed, readiness and match scores are calculated by transparent rules, and nothing in the app promises a job. There are no fake job listings, invented links, pricing claims or made-up statistics.

---

## Contents

1. [Features](#features)
2. [Project structure](#project-structure)
3. [Requirements](#requirements)
4. [Quick start](#quick-start)
5. [Configuration](#configuration)
6. [AI provider setup](#ai-provider-setup)
7. [Running in production](#running-in-production)
8. [Testing](#testing)
9. [API reference](#api-reference)
10. [Design notes](#design-notes)
11. [Security](#security)
12. [Known limits](#known-limits)

---

## Features

| Area | What it does |
| --- | --- |
| Landing page | Hero, benefits, features, how it works, 10 career-path cards with a detail dialog, learning/journey sections, CTA, footer. Light and dark themes, mobile menu. |
| Authentication | Register, login, logout, forgot/reset password, change password, account deletion. Passwords hashed with bcrypt, JWT in an HTTP-only cookie, session revocation, expired-token handling, duplicate-email handling. |
| Onboarding and profile | Four-step questionnaire (skippable), editable at any time from **My Career Profile**. |
| Dashboard | 14-item sidebar (drawer on mobile), real stats from the database, suggestions, weekly goals, empty states everywhere. |
| AI Career Advisor | Ranked career recommendations, side-by-side comparison (calculated, no AI), and a chat assistant that knows the student's profile and roadmap. |
| Learning Roadmap | AI-generated stages, weeks and tasks. Complete tasks with time spent, mark a task as difficult (adds practice), pause/resume, add your own tasks, adapt the remaining plan (keeps completed work), or reset (explicit confirmation). Weekly plan generator. |
| Skill Gap Analyzer | Calculated comparison with a role baseline, with evidence shown separately (self-reported, interview score, tasks practised). Optional AI improvement plan. |
| Projects | AI project ideas that avoid duplicates; status tracking, repo link and notes. |
| Learning Resources | Curated catalog of 144 entries (official docs, courses, practice sites) with filters, bookmarks, and attaching to roadmap tasks. The AI can only refer to resources by catalog key, never invent URLs. |
| Interview Preparation | Role-specific questions, scored feedback per answer, retry up to 5 times, topic performance and weak-topic practice. |
| Resume and portfolio | Upload a PDF or `.txt` (processed in memory, never stored as a file) or paste text. Portfolio analysis fetches public pages safely and says plainly when a page cannot be read. |
| Internship readiness | Transparent weighted score, checklist, job-description analyser compared with your skills, clearly labelled **sample** postings. |
| Progress | Study hours, streaks, charts, achievements, manual study log. |
| Automation | Event-driven suggestions: milestone notices, extra practice after repeated struggle, skill-gap alerts after profile changes, practice after weak interview topics. Can be turned off in Settings. |
| Settings | Theme (also in the navbar), weekly goals, time zone, notification switches, password, account deletion. |

## Project structure

```
careerpilot-ai/
├── backend/                 Express API (Node 20+, ES modules)
│   ├── src/
│   │   ├── app.js           App factory (also serves frontend/dist if built)
│   │   ├── server.js        Entry point (env check, DB connect, catalog seed)
│   │   ├── config/          Environment parsing and DB connection
│   │   ├── controllers/     Request handlers (zod-validated)
│   │   ├── routes/          Route definitions
│   │   ├── middleware/      Auth, CSRF header, validation, rate limits, errors
│   │   ├── models/          Mongoose models
│   │   ├── services/        Business logic; services/ai holds the provider layer
│   │   ├── data/            Role catalog, learning-resource catalog, sample jobs
│   │   ├── scripts/         seed.js, verifyResources.js
│   │   └── utils/
│   └── tests/               Vitest + Supertest
└── frontend/                React + Vite + Tailwind
    ├── public/              Favicon and logo SVGs
    └── src/
        ├── components/      brand, ui kit, layout, landing, profile, shared
        ├── context/         Theme, Toast, Auth
        ├── hooks/           useFetch, useAction, useThemeColors, ...
        ├── lib/             API client, formatters, validators
        └── pages/           Public/auth pages and pages/app/* dashboard modules
```

## Requirements

- Node.js 20 or newer (developed on Node 22)
- A MongoDB server (local, Docker, or MongoDB Atlas)
- An API key for an AI provider (only needed for AI features; everything else works without one)

## Quick start

```bash
# 1. Install dependencies
cd backend  && npm install
cd ../frontend && npm install

# 2. Configure the backend
cd ../backend
cp .env.example .env
#   edit .env: set JWT_SECRET (a long random string), MONGODB_URI and the AI_* values
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # a good JWT_SECRET

# 3. Start the API (terminal 1)
npm run dev            # http://localhost:5000

# 4. Start the web app (terminal 2)
cd ../frontend
npm run dev            # http://localhost:5173  (proxies /api to :5000)
```

On first start the server creates indexes and seeds the learning-resource catalog automatically. You can also run `npm run seed` in `backend/`.

A local MongoDB with Docker:

```bash
docker run -d --name careerpilot-mongo -p 27017:27017 mongo:7
```

### Without an AI key

The server starts and prints that AI is not configured. All non-AI features work (auth, profile, calculated skill gaps and comparisons, resources, progress, readiness score). AI actions return a clear, retryable-or-not error that the UI shows next to the button; nothing is faked.

## Configuration

### Backend (`backend/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` turns on secure cookies by default and quieter errors. |
| `PORT` | `5000` | API port. |
| `CLIENT_URL` | `http://localhost:5173` | Comma-separated allowed browser origins (CORS). |
| `TRUST_PROXY` | empty | Number of reverse proxies in front of the API, so rate limits see real IPs. |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/careerpilot` | Database connection string. |
| `MONGODB_TEST_URI` | unset | Tests only: server on which throw-away test databases may be created. |
| `JWT_SECRET` | **required** | At least 32 characters. The server refuses to start otherwise. |
| `JWT_EXPIRES_IN` | `7d` | Session lifetime. |
| `COOKIE_SECURE` | `true` in production | Send the cookie only over HTTPS. |
| `COOKIE_SAMESITE` | `lax` | Use `none` (with `COOKIE_SECURE=true`) only if the frontend and API are on different sites. |
| `AI_PROVIDER` | `anthropic` | `anthropic` or `openai` (any OpenAI-compatible endpoint). |
| `AI_API_KEY` | empty | Provider key. Keep it server-side only. |
| `AI_MODEL` | `claude-sonnet-5-5` | Model identifier for the chosen provider. |
| `AI_BASE_URL` | provider default | Override for proxies, OpenRouter, Groq, Ollama, vLLM, etc. |
| `AI_TIMEOUT_MS` | `180000` | Per-request timeout. |
| `AI_JSON_MODE` | `true` | openai provider: request `response_format=json_object`. Disable for servers without support. |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `MAIL_FROM` | empty | Password-reset emails. With no `SMTP_HOST`, the reset link is printed to the server console in development and nothing is sent. |

### Frontend (`frontend/.env`)

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Leave empty in development (Vite proxies `/api`). In production either serve the API on the same origin, or set the full API URL. |
| `VITE_SOCIAL_GITHUB`, `VITE_SOCIAL_LINKEDIN`, `VITE_SOCIAL_X` | Footer social links (default to each platform's home page). |
| `VITE_CONTACT_EMAIL` | Enables the contact form on `/contact` (opens the visitor's email app). |

Secrets live only in environment variables. `.env` files are git-ignored; only `.env.example` files are committed.

## AI provider setup

The AI layer is provider-agnostic (`backend/src/services/ai`). Switch providers by changing environment variables only.

**Anthropic**

```
AI_PROVIDER=anthropic
AI_API_KEY=<your key>
AI_MODEL=<a model id available to your account>
```

**OpenAI-compatible (OpenAI, OpenRouter, Groq, local servers)**

```
AI_PROVIDER=openai
AI_API_KEY=<your key>
AI_MODEL=<model id>
AI_BASE_URL=https://api.openai.com/v1      # or your provider's /v1 base URL
```

How it behaves:

- Structured features ask for JSON, validate it with zod, and make one repair attempt if the model returns something invalid. If it still fails, the user sees a clear error and a Retry button; nothing is stored and no placeholder content is substituted.
- User text is fenced in tags inside prompts and treated as data.
- The model may reference learning resources only by catalog key. Unknown keys are dropped, so links always come from the curated catalog.
- Skill-gap scores, job-description matches and readiness scores are calculated in code, not by the model.
- AI endpoints are rate limited per user.

## Running in production

```bash
cd frontend && npm run build           # creates frontend/dist
cd ../backend
NODE_ENV=production npm start
```

When `frontend/dist` exists the API serves it (with SPA fallback), so a single origin serves both the app and `/api`. This is the simplest and recommended setup, and keeps cookies first-party.

Checklist: HTTPS in front of the app, `COOKIE_SECURE=true`, a strong `JWT_SECRET`, `CLIENT_URL` set to your public origin, `TRUST_PROXY` set when behind a proxy, MongoDB with authentication, SMTP configured for password resets, regular database backups.

## Testing

```bash
# Backend: 81 tests (auth, authorization, roadmap lifecycle, AI error handling, automation, uploads, SSRF guard, ...)
cd backend
npm test                                          # starts an in-memory mongod (downloads it the first time)
MONGODB_TEST_URI=mongodb://127.0.0.1:27017 npm test   # or use an existing MongoDB; temporary databases are dropped afterwards

# Frontend: unit tests for validators, formatters, error parsing and form mapping
cd frontend && npm test
```

The backend tests inject a **scripted fake AI provider** (`tests/helpers/fakeAI.js`) through `setProvider`. It exists only in the test helpers and is never used by the running application. It lets the suite exercise the real validation, persistence and automation code without network access or cost. Live provider calls are not covered by automated tests, so run through the AI features manually once with your own key.

## API reference

Base path `/api`. All bodies are JSON unless noted. Authentication is the HTTP-only `cp_token` cookie set by login/register.

Conventions:

- **CSRF guard:** every non-GET request must send the header `X-Requested-With: CareerPilot` (the bundled client does this automatically).
- **Errors:** `{ "error": { "code": "STRING", "message": "Human readable", "details": [...], "retryable": true|false } }`.
- **Pagination:** list endpoints accept `?page=1&limit=20` and return `{ items, meta: { page, limit, total, pages } }`.
- **Ownership:** every resource is scoped to the signed-in user. Another user's id returns `404`.
- **Rate limits** (per IP unless noted): global 600 / 15 min; login and register 20 / 15 min; password reset 6 / hour; AI generation 30 / 10 min per user; resume upload 12 / 10 min.
- 🔒 = requires login. 🤖 = calls the AI provider (can return `AI_NOT_CONFIGURED`, `AI_UNAVAILABLE`, `AI_INVALID_OUTPUT`, `AI_RATE_LIMITED`).

### Health and meta

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Liveness and database status. |
| GET | `/meta/roles` | Public list of the 10 supported career roles. |
| GET | `/meta/roles/:id` | Public role detail with entry-level skill baseline. |
| GET | `/meta/ai-status` 🔒 | Whether an AI provider is configured. |

### Auth

| Method | Path | Body | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | `name, email, password` | Creates an account and signs in. `409 EMAIL_TAKEN` for duplicates. |
| POST | `/auth/login` | `email, password` | Signs in. Same error for unknown email and wrong password. |
| POST | `/auth/logout` | | Clears the cookie. |
| GET | `/auth/me` 🔒 | | Current user and preferences. |
| POST | `/auth/forgot-password` | `email` | Always responds the same way, whether or not the account exists. |
| POST | `/auth/reset-password` | `token, password` | Single-use token, 30-minute expiry. |
| POST | `/auth/change-password` 🔒 | `currentPassword, newPassword` | Revokes other sessions. |
| DELETE | `/auth/account` 🔒 | `password, confirm: "DELETE"` | Permanently deletes the account and all owned data. |

Password rule: 8 to 128 characters with at least one letter and one number.

### Profile

| Method | Path | Description |
| --- | --- | --- |
| GET | `/profile` 🔒 | Profile and onboarding status. |
| PUT | `/profile` 🔒 | Partial update. Changes can trigger skill-gap suggestions. |
| POST | `/profile/onboarding` 🔒 | Save the questionnaire and finish onboarding. |
| POST | `/profile/onboarding/skip` 🔒 | Skip onboarding. |
| GET | `/profile/skill-suggestions?q=` 🔒 | Skill name autocomplete (aliases normalised). |

### Dashboard

| Method | Path | Description |
| --- | --- | --- |
| GET | `/dashboard` 🔒 | One aggregated read: roadmap, upcoming tasks, weekly goals, streak, totals, skill gap summary, projects, suggestions, interview stats, readiness. |

### Career advisor

| Method | Path | Description |
| --- | --- | --- |
| POST | `/careers/recommend` 🔒🤖 | `{ count?, focusRole?, note? }` Generate and store recommendations. |
| POST | `/careers/compare` 🔒 | `{ roleIds: [2-4 ids] }` Calculated comparison (no AI). |
| GET | `/careers/latest` 🔒 | Most recent recommendation set or `null`. |
| GET | `/careers` 🔒 | History (paginated). |
| GET / DELETE | `/careers/:id` 🔒 | Fetch or delete one set. |

### Chat assistant

| Method | Path | Description |
| --- | --- | --- |
| POST | `/chat/send` 🔒🤖 | `{ content, conversationId? }` Nothing is stored if the AI call fails, so the same message can be retried. |
| GET | `/chat/conversations` 🔒 | List. |
| GET / PATCH / DELETE | `/chat/conversations/:id` 🔒 | Fetch, rename (`{ title }`), delete. |

### Roadmaps

| Method | Path | Description |
| --- | --- | --- |
| GET | `/roadmaps` 🔒 | List with progress. `?status=active` etc. |
| POST | `/roadmaps/generate` 🔒🤖 | `{ role, notes?, recommendationId?, force? }`. `409 ROADMAP_EXISTS` if an in-progress roadmap for that role exists (pass `force: true` to create another). |
| GET | `/roadmaps/:id` 🔒 | Roadmap with stages, milestones, tasks, current week and progress. |
| PATCH | `/roadmaps/:id` 🔒 | `{ status: active|paused|archived, title? }`. |
| DELETE | `/roadmaps/:id` 🔒 | Delete roadmap and its tasks. |
| POST | `/roadmaps/:id/regenerate` 🔒🤖 | `{ mode: adapt|reset, notes?, confirmReset? }`. `adapt` keeps completed tasks; `reset` requires `confirmReset: true`. The AI call happens before any change, so a failure never costs data. |
| POST | `/roadmaps/:id/tasks` 🔒 | Add your own task. |
| PATCH | `/roadmaps/tasks/:taskId` 🔒 | `{ status?, minutesSpent?, title?, description? }`. Completing a task updates progress, streaks, achievements and may create suggestions. |
| POST | `/roadmaps/tasks/:taskId/struggle` 🔒 | `{ note? }` Records difficulty; may return an extra-practice suggestion. |
| DELETE | `/roadmaps/tasks/:taskId` 🔒 | Remove a task you added. |

### Skills, projects, resources

| Method | Path | Description |
| --- | --- | --- |
| GET | `/skills/gap?roleId=` 🔒 | Calculated gap against a role (defaults to the target role). |
| POST | `/skills/gap/plan` 🔒🤖 | Create and store an improvement plan. |
| GET | `/skills/gap/reports` , `/skills/gap/reports/:id` 🔒 | History. |
| DELETE | `/skills/gap/reports/:id` 🔒 | Delete. |
| GET | `/projects` 🔒 | `?status=&difficulty=` list with status counts. |
| POST | `/projects/recommend` 🔒🤖 | `{ count?, focus?, roleId? }`. |
| GET / PATCH / DELETE | `/projects/:id` 🔒 | PATCH `{ status?, repoUrl?, notes? }`. |
| GET | `/resources` 🔒 | `?q=&type=&difficulty=&topic=&role=&technology=&bookmarked=true`. |
| GET | `/resources/facets` 🔒 | Filter options and the catalog notice. |
| GET | `/resources/bookmarks` 🔒 | Your bookmarks. |
| POST / DELETE | `/resources/:id/bookmark` 🔒 | Bookmark (optional `{ taskId, note }` attaches it to a task) or remove. |

### Interview preparation

| Method | Path | Description |
| --- | --- | --- |
| POST | `/interview/sessions` 🔒🤖 | `{ role, difficulty, counts? }` (1 to 12 questions). |
| GET | `/interview/sessions` , `/interview/sessions/:id` 🔒 | List and detail. The rubric stays hidden until a question has been attempted. |
| POST | `/interview/sessions/:id/questions/:qid/answer` 🔒🤖 | `{ answer }`. Scored feedback; max 5 attempts per question. |
| POST | `/interview/sessions/:id/finish` 🔒 | Compute overall and topic scores. |
| DELETE | `/interview/sessions/:id` 🔒 | Delete. |
| GET | `/interview/stats` 🔒 | Topic performance, weak topics and matching catalog resources. |

### Resume and portfolio

| Method | Path | Description |
| --- | --- | --- |
| POST | `/resume/analyze` 🔒🤖 | `multipart/form-data`: `role`, `file` (PDF or `.txt`, up to 5 MB). Processed in memory; scanned PDFs are rejected with an explanation. |
| POST | `/resume/analyze-text` 🔒🤖 | `{ role, text }`. |
| POST | `/resume/portfolio` 🔒🤖 | `{ role, url?, details? }`. Public pages only (SSRF-guarded). If the page cannot be read and no description is given, returns `422 PORTFOLIO_UNREACHABLE` and analyses nothing. |
| POST | `/resume/:id/reanalyze` 🔒🤖 | `{ role }` re-run for another role. |
| GET | `/resume` , `/resume/:id` 🔒 | History. Stored resume text is never returned. |
| DELETE | `/resume/:id` 🔒 | Delete. |

### Readiness

| Method | Path | Description |
| --- | --- | --- |
| GET | `/readiness?roleId=` 🔒 | Score, weighted components, checklist. |
| GET | `/readiness/sample-jobs` | Clearly labelled **sample** postings (not real openings). |
| POST | `/readiness/jobs` 🔒🤖 | `{ jobDescription, roleId? }`. Extracts requirements with AI; the match is calculated from your skills in code. |
| GET | `/readiness/jobs` , `/readiness/jobs/:id` 🔒 | History; detail re-evaluates the match against your current profile. |
| PATCH | `/readiness/jobs/:id/checklist/:index` 🔒 | `{ done }`. |
| DELETE | `/readiness/jobs/:id` 🔒 | Delete. |

Readiness score weights: skills coverage 40, projects 20, resume 15, interview practice 15, roadmap progress 10.

### Progress, suggestions, notifications, saved, settings

| Method | Path | Description |
| --- | --- | --- |
| GET | `/progress?days=30` 🔒 | Totals, streaks, daily series, weekly goals, achievements. |
| GET | `/progress/series` , `/progress/achievements` 🔒 | Parts of the above. |
| POST | `/progress/log` 🔒 | `{ minutes, skills?, note? }` manual study log. |
| GET | `/suggestions` 🔒 | `?status=&type=`. |
| POST | `/suggestions/generate` 🔒🤖 | `{ type: weekly_plan | progress_summary | internship_checklist | interview_practice }`. |
| POST | `/suggestions/:id/respond` 🔒 | `{ action: accept|dismiss|save }`. Returns a `result.redirect` where relevant. |
| PATCH | `/suggestions/:id/checklist/:index` 🔒 | `{ done }`. |
| GET | `/notifications` , `/notifications/unread-count` 🔒 | List and badge count. |
| PATCH | `/notifications/:id/read` , POST `/notifications/read-all` 🔒 | Mark read. |
| DELETE | `/notifications/:id` , `/notifications/read` 🔒 | Delete one, or all read. |
| GET / POST | `/saved` 🔒 | List or save `{ kind, title, summary?, sourceId?, payload?, note? }`. `409 ALREADY_SAVED` on duplicates. |
| PATCH / DELETE | `/saved/:id` 🔒 | Edit note, delete. |
| GET | `/settings` 🔒 | User, preferences and profile summary. |
| PUT | `/settings/preferences` 🔒 | `{ theme?, timezone?, notifications?, automationEnabled?, weeklyGoalHours?, weeklyGoalTasks?, preferredStudyTime? }`. |

## Design notes

- **Theme.** CSS variables hold RGB triplets and Tailwind reads them with alpha, so every component adapts. Dark palette: background `#0F0A1F`, surface `#24153F`, primary `#8B5CF6`, accent cyan `#22D3EE`, text `#F5F3FF`. The choice is saved in `localStorage` (applied before first paint, so there is no flash) and mirrored to the account so it follows the user across devices.
- **Logo.** A miniature airplane flies through the "CareerPilot" wordmark. Icon-only and full versions are in `frontend/public` and as the `Logo` component, and the icon is the favicon.
- **Streaks and weeks** use the user's saved time zone, not the server's.
- **Self-reported vs assessed.** The skill-gap view shows self-reported level, interview score and tasks practised side by side. A skill is downgraded to "needs improvement" if interview answers on that topic score well below the self-reported level.

## Security

- Passwords hashed with bcrypt; JWT in an HTTP-only, SameSite cookie; tokens carry a version so password changes and account deletion revoke sessions.
- Required custom header on state-changing requests, strict CORS allow-list, Helmet headers, request-body size limits, NoSQL operator stripping, zod validation on every input.
- Rate limiting on global, auth, password-reset, AI and upload routes.
- Every query is scoped to the signed-in user; accessing someone else's id returns 404.
- Resume uploads: type and magic-number check, 5 MB cap, memory-only processing, extracted text excluded from API responses.
- Portfolio fetching blocks private and loopback addresses (checked after DNS resolution), only allows ports 80 and 443, limits redirects, time and size.
- The AI provider key never reaches the browser.

## Known limits

- Live AI provider calls and a real MongoDB server were not exercised by the automated test run in the environment this was built in; the AI logic is covered with a scripted provider and the database layer with a MongoDB-compatible stand-in. Please run the test suite against your own MongoDB and try each AI feature once with your key.
- Learning-resource links are curated by hand and have not been checked live. `npm run verify:resources` (in `backend/`) checks them from a machine with internet access and records the result.
- Scanned or image-only PDFs cannot be read; paste the text instead.
- Portfolio sites that render entirely in the browser (single-page apps) may return little text. The analyser says so and asks for a description.
- AI feedback, scores and timelines are practice signals and estimates, not predictions of hiring outcomes.
