<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/html5/html5-original.svg" width="64" height="64" alt="HTML5" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/css3/css3-original.svg" width="64" height="64" alt="CSS3" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg" width="64" height="64" alt="TypeScript" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg" width="64" height="64" alt="React" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg" width="64" height="64" alt="Node.js" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/postgresql/postgresql-original.svg" width="64" height="64" alt="PostgreSQL" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/yarn/yarn-original.svg" width="64" height="64" alt="Yarn" />
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/githubactions/githubactions-original.svg" width="64" height="64" alt="GitHub Actions" />
</p>

<h1 align="center">
  💘 Blizko Dating App
</h1>

<p align="center">
  <b>An educational dating service: user profiles, discovery by interests and city, mutual likes, matches, messaging, and Blind Date.</b>
</p>

<p align="center">
  <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Blizko&backgroundColor=b6e3f4&clothingColor=feebc3&hairColor=ffdbac&facialHairColor=000000&skinColor=d2a177" width="120" height="120" alt="Blizko mascot" />
</p>

<p align="center">
  <a href="README.md">🇷🇺 Русская версия</a> · <a href="spec.md">spec.md</a> · <a href="intent.md">intent.md</a> · <a href="AGENTS.md">AGENTS.md</a>
</p>

---

## 👥 Team

| 👤 Azimi Ahad | 👤 Babikov Nikita | 👤 Buzanakov Airat | 👤 Paklin Artem | 👤 Chepurnykh Daniil |
| :-----------: | :---------------: | :----------------: | :-------------: | :------------------: |
|    RIS25-2    |      RIS25-2      |      RIS25-2       |     RIS25-2     |       RIS25-1        |

> HSE University, Perm — educational web development team project.

---

> [!IMPORTANT]
> The **Discover** section is available only after completing the required profile fields.
>
> **Disliking a match is not allowed** — the match and message history are preserved.
>
> A **hidden profile** disappears from discovery and cannot start a new **Blind Date**, but its existing chat history remains readable.

---

## 📑 Table of Contents

- [📖 About](#about)
- [🖥️ Frontend](#frontend)
  - [⚛️ React](#react)
  - [🚀 Frontend Quick Start](#frontend-quick-start)
  - [🧭 Routing](#routing)
  - [🔄 State](#state)
  - [🎨 Styling](#styling)
  - [♿ Accessibility](#accessibility)
    - [Display Modes](#display-modes)
    - [Contrast and Readability](#contrast-and-readability)
    - [Keyboard Navigation](#keyboard-navigation)
    - [Semantic Markup and ARIA](#semantic-markup-and-aria)
    - [Animations and Motion](#animations-and-motion)
    - [Responsiveness](#responsiveness)
    - [Accessibility Testing](#accessibility-testing)
- [⚙️ Backend](#backend)
  - [🧱 Stack](#stack)
  - [🚀 Quick Start](#quick-start)
  - [🔌 API](#api)
  - [🤔 Design Decisions](#design-decisions)
  - [Current Limitations](#current-limitations)
- [🏗️ Infrastructure](#infrastructure)
  - [📦 Package Manager](#package-manager)
  - [🟢 Node.js](#nodejs)
  - [🔷 TypeScript](#typescript)
  - [⚡ Bundler](#bundler)
  - [🤖 CI](#ci)
- [🧪 Testing](#testing)
- [🧪 Test account for the demo](#test-account-for-the-demo)
- [✅ Demo Checklist](#demo-checklist)
- [🛟 Technical Support](#technical-support)
- [📊 Audit Status](#audit-status)

---

## 📖 About

Blizko is a student web development project at HSE University, Perm. The frontend is a React single-page application in `src/`; the REST API and PostgreSQL integration are in `server/`. The interface is currently in Russian. See [intent.md](intent.md) for the project brief and [spec.md](spec.md) for the original product specification. Some specified features and known defects are listed in [Current limitations](#current-limitations) and in the latest audit.

| Document                  | Description                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------- |
| 📝 [intent.md](intent.md) | Project brief: problem, target audience, constraints                                     |
| 📘 [spec.md](spec.md)     | Final v3 specification: architecture, routes, auth, discovery, likes, messages, settings |
| 🤖 [AGENTS.md](AGENTS.md) | Repository rules and instructions for team members and AI agents                         |

---

## 🖥️ Frontend

### ⚛️ React

Installed versions are **React 19.3.1** and **React DOM 19.3.1** (range `^19.3.1`), **React Router DOM 6.30.6**, **TypeScript 7.x** (`7.0.2` in the frontend lockfile), **Vite 6.4.6**, **Vitest 4.1.12**, and **jsdom 31.3.0**. It is a single-page application: `src/main.tsx` mounts `App` in `#root`. Components live in `src/components/` (Avatar, Icon, Layout, Logo, Tile, CupidArrows, AccessibilitySwitcher, etc.) and pages in `src/pages/` (Landing, Auth, Dating, Likes, Messages, Profile, Settings, Campfire, BlindDate).

All screens use the server API and PostgreSQL: registration, profile, settings, discovery, likes, Campfire, Blind Date, messages, and Cupid's Arrows. Client-side fake data has been removed; demo profiles are created by server migrations and seeds and marked with the `is_demo` flag.

> [!IMPORTANT]
> ✅ **Strict typing** across all files: `strict`, `noUnusedLocals`, `noUnusedParameters` are enabled. Type checking is a required part of the build.

### 🚀 Frontend Quick Start

```bash
yarn install
yarn dev      # http://localhost:5173; /api requests are proxied to http://localhost:3000
```

For local development, first start PostgreSQL and the server from `server/` (see [Quick Start](#quick-start)). Use `yarn build` for a production build (runs `tsc --noEmit` and then `vite build`) and `yarn preview` for a local preview. When publishing the frontend and API on different origins, copy the root `.env.example` to `.env`, set `VITE_API_URL` (the full API root, e.g. `https://example.com/api`), and rebuild; on the server, set `CORS_ORIGIN` to the frontend origin as well.

### 🧭 Routing

Uses `react-router-dom` 6.30.6. Routes:

| Path                  | Page                              |
| --------------------- | --------------------------------- |
| `/`                   | Landing page (`Landing`)          |
| `/login`, `/register` | Sign in and registration (`Auth`) |
| `/app`                | Discover (`Dating`)               |
| `/app/likes`          | Likes (`Likes`)                   |
| `/app/campfire`       | Campfire (`Campfire`)             |
| `/app/blind-date`     | Blind Date (`BlindDate`)          |
| `/app/messages`       | Messages (`Messages`)             |
| `/app/profile`        | My profile (`Profile`)            |
| `/app/settings`       | Settings (`Settings`)             |

Unknown routes redirect to the landing page via a catch-all `Route`, so a typo in the URL never leaves the user on a blank page.

### 🔄 State

No external state manager: state lives in components via `useState` (discovery filters, active conversation, message draft, profile editing). Data is loaded from the REST API; there is no shared client cache or WebSocket. The message list is refreshed by polling every 6 seconds, while unread and new-match counters in `Layout` are refreshed every 8 seconds (and when the tab regains focus).

### 🎨 Styling

Styles are in a single `src/styles.css` with design tokens in `:root` (base palette: warm light background + ink + rose accent; separate token sets cover the dark theme, high contrast, and colorblind-friendly modes). **CSS Grid** is used for the app layout and card grids; **Flexbox** for panels, buttons, and chats.

📱 **Responsiveness:** on tablets and phones, the sidebar becomes a bottom panel, grids collapse into a single column.

🎬 **Animations** (smooth button transitions, animated toggles in settings, logo hover animation, and the campfire animation) are disabled when `prefers-reduced-motion: reduce`.

### ♿ Accessibility

The accessibility system implements display modes and targets **WCAG 2.2 AA**; below is the breakdown of what is implemented, automatically verified, and requires manual checks.

#### Display Modes

The eye-shaped display-mode switcher (`src/components/AccessibilitySwitcher.tsx`) sits in the top-right of the landing header and in the app sidebar / mobile bar. The number of active modes appears below the eye. It allows combining the following modes:

- **Light theme** — default, warm light background (`#fdf8f9`);
- **Dark theme** — for comfortable reading in low-light environments;
- **High contrast** — enhanced element visibility (dark text on white or white on black);
- **Colorblind-friendly mode** — Okabe–Ito palette with states duplicated via text and shapes instead of relying on color alone;
- **Low-vision mode** — enlarged interface elements, text scale from 100% to 200% (steps: 100%, 110%, 120%, 130%, 150%, 175%, 200%);
- **Automatic dark theme** — if the system has dark mode enabled (`prefers-color-scheme: dark`) and the user hasn't manually selected a mode.

All selected modes are stored in `localStorage` under the key `blizko.a11y.v1` and applied before the first paint to avoid a white background "flash" on reload. The settings contain no personal data, passwords, or tokens.

#### Contrast and Readability

- Color tokens target **WCAG 2.2 AA**: normal text contrast of at least **4.5:1**, large text and non-text elements of at least **3:1**;
- Automated tests (`src/a11y/contrast.test.ts`) compute actual contrast ratios of tokens and verify all combinations of themes (light/dark), contrast (normal/high), and colorblind mode (on/off), including the online indicator;
- Text scale (100–200%) and 320 CSS px width checks are **not automated** and are performed manually via the checklist;
- When colorblind mode is enabled, button states, toggles, and labels are additionally displayed with text or shapes (e.g., a checkmark or X instead of color-only indication).

#### Keyboard Navigation

- All interactive elements (buttons, links, toggles, input fields) are keyboard-operable;
- Visible focus via `:focus-visible` — outline or highlight appears only during keyboard navigation, not on mouse click;
- Logo, action buttons, and menus support Tab navigation and Enter/Space activation.

#### Semantic Markup and ARIA

- Semantic HTML5 elements are used (`<nav>`, `<main>`, `<aside>`, `<button>`, `<label>`);
- Accessibility attributes: `aria-label`, `aria-pressed`, `aria-current`, `aria-checked`, `aria-hidden`;
- Roles: `role="alert"` for important messages, `role="status"` for status updates, `role="switch"` for toggles, `role="progressbar"` for indicators;
- Form field labels and hints (`hint`) are associated via `label` and `aria-describedby`;
- Decorative elements (icons, dividers) are hidden from screen readers via `aria-hidden="true"`.

#### Animations and Motion

- All animations (smooth button transitions, animated toggles in settings, logo hover animation, campfire animation in the "Campfire" section) are disabled when the system setting `prefers-reduced-motion: reduce` is active;
- With animations disabled, interface elements remain functional and visible, just without smooth transitions;
- This is important for users with vestibular disorders and motion sensitivity.

#### Responsiveness

- On tablets and phones, the sidebar becomes a bottom panel, grids collapse into a single column;
- The layout is designed for text scale up to 200% and 320 CSS px width, **however full scale verification requires manual browser testing** on all pages (`/`, `/login`, `/register`, `/app`, `/app/likes`, `/app/messages`, `/app/profile`, `/app/settings`, `/app/campfire`, `/app/blind-date`);
- Browser zoom support up to 200% without loss of functionality is also verified manually.

#### Accessibility Testing

- Automated contrast tests (`src/a11y/contrast.test.ts`) compute actual contrast ratios of all color tokens and verify all display mode combinations, including the online indicator on surface and background;
- Text scale normalization tests (`src/a11y/preferences.test.ts`) cover valid steps, boundaries, and invalid values (strings, `NaN`, `Infinity`, `null`, objects);
- Switcher tests (`src/components/AccessibilitySwitcher.test.tsx`) verify settings persistence and application, reset modes without losing theme, Escape close with focus return, outside-click close, active mode count display, and scale button disabling at boundaries;
- Logo tests (`src/components/Logo.test.tsx`) verify SVG ID uniqueness and correct `url(#...)` references across multiple instances;
- Manual checklist in `spec.md` before demo includes scenarios for low-vision users, colorblind mode, and keyboard navigation;
- Browser tests (Playwright/axe-core) are not configured; WCAG 2.2 AA results are confirmed only for automatically verified contrast criteria and stated switcher scenarios.

---

## ⚙️ Backend

The backend lives in [`server/`](server/README.md): Node.js + TypeScript (strict), Express 5, PostgreSQL 16+, no ORM. The source `server/README.md` still contains some stale details (dev dependency versions, login limits, API list); current contracts and limitations are listed below and in the latest audit.

> [!TIP]
> 📚 Additional server operations notes and known limitations are in [`server/README.md`](server/README.md) and [`docs/audits/2026-12-26-comprehensive-audit.md`](docs/audits/2026-12-26-comprehensive-audit.md).

### 🧱 Stack

| Component     | Technology                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------- |
| 🟢 Runtime    | Node.js `^20.19.0` or `>=22.12.0` (CI uses Node 24), TypeScript strict 7.x                      |
| 🚂 Framework  | Express 5 (`5.3.0`), PostgreSQL 16+ (`pg` `8.23.1` driver with pool)                            |
| 🔐 Security   | `argon2` `0.45.3` (argon2id) for passwords, `jsonwebtoken` `9.0.3` (HS256, 7 days) for sessions |
| ✅ Validation | `zod` `4.6.7` for validation, `date-fns` for age calculation                                    |
| 🗄️ Database   | Migrations (`server/migrations/`), seeds (`server/seeds/`), integration tests (`server/tests/`) |
| 🧪 Testing    | Vitest `4.1.12` + Supertest; dev dependency `vite` `8.4.4`                                     |

### 🚀 Quick Start

```bash
cd server
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
# Edit DATABASE_URL, TEST_DATABASE_URL, JWT_SECRET, CORS_ORIGIN

docker compose up -d db       # PostgreSQL 16, if Docker is available
yarn install
yarn migrate                  # migrations/*.sql, tracked in schema_migrations
yarn seed                     # idempotent demo data (local demo only)
yarn dev                      # http://localhost:3000
```

For a production run, use `yarn build` and `yarn start`. If Docker is unavailable, any local PostgreSQL 16+ works: create databases `blizko` and `blizko_test` and point to them in `.env`. The server does not apply migrations automatically on startup — run `yarn migrate` separately.

### 🔌 API

Protected routes accept either `Authorization: Bearer <JWT>` or the `blizko_session` httpOnly cookie (set by login/registration; the browser client uses the cookie).

| Method   | Path                        | Auth          | Description                                                               |
| -------- | --------------------------- | ------------- | ------------------------------------------------------------------------- |
| `GET`    | `/api/health`               | —             | API health check (`{ ok: true }`)                                         |
| `POST`   | `/api/auth/register`        | —             | Register an account and profile (transaction; 5 attempts/hour per IP)     |
| `POST`   | `/api/auth/login`           | —             | Sign in; returns JWT and sets cookie                                      |
| `POST`   | `/api/auth/logout`          | —             | Clear browser cookie                                                      |
| `GET`    | `/api/reference`            | —             | List cities and interests                                                 |
| `GET`    | `/api/me`                   | Bearer/cookie | Read profile, city, interests, settings                                  |
| `PATCH`  | `/api/me`                   | Bearer/cookie | Update profile, hide profile, Cupid preferences, `photo_url`              |
| `POST`   | `/api/me/photo`             | Bearer/cookie | Upload WebP photo (raw body up to 2 MB)                                   |
| `POST`   | `/api/me/heartbeat`         | Bearer/cookie | Update `last_seen_at`                                                     |
| `GET`    | `/api/photos/:userId`       | —             | Serve WebP from `user_photos` (public route; see limitations)             |
| `GET`    | `/api/discover`             | Bearer/cookie | Filtered profiles with keyset pagination                                  |
| `POST`   | `/api/likes`                | Bearer/cookie | Like or pass on a profile (transaction)                                   |
| `GET`    | `/api/matches`              | Bearer/cookie | List matches with online status                                           |
| `GET`    | `/api/matches/:id`          | Bearer/cookie | Match header + online                                                     |
| `POST`   | `/api/matches/:id/seen`     | Bearer/cookie | Clear the "New" marker after viewing                                      |
| `POST`   | `/api/matches/:id/read`     | Bearer/cookie | Mark match messages as read                                               |
| `GET`    | `/api/matches/:id/messages` | Bearer/cookie | Message history (no server-side search)                                   |
| `POST`   | `/api/matches/:id/messages` | Bearer/cookie | Send a message (transaction)                                              |
| `GET`    | `/api/messages/unread`      | Bearer/cookie | Unread message overview                                                   |
| `GET`    | `/api/cupid`                | Bearer/cookie | Weekly arrow balance + incoming pending arrows                            |
| `POST`   | `/api/cupid`                | Bearer/cookie | Send an arrow (up to 200 characters, transaction)                         |
| `POST`   | `/api/cupid/:id/accept`     | Bearer/cookie | Accept an arrow, create a match (not wired to UI yet)                     |
| `POST`   | `/api/cupid/:id/decline`    | Bearer/cookie | Decline an arrow (sending again after a decline is allowed)               |
| `POST`   | `/api/blocks`               | Bearer/cookie | Block a user: removes likes and match (transaction)                       |
| `DELETE` | `/api/blocks/:blocked_id`   | Bearer/cookie | Remove a block                                                            |
| `GET`    | `/api/blind-date`           | Bearer/cookie | Current Blind Date state and anonymous messages                           |
| `POST`   | `/api/blind-date/start`     | Bearer/cookie | Start a date / join the queue / find a partner                            |
| `DELETE` | `/api/blind-date`           | Bearer/cookie | Leave the waiting queue                                                   |
| `POST`   | `/api/blind-date/messages`  | Bearer/cookie | Send an anonymous message (demo partner replies automatically)            |
| `POST`   | `/api/blind-date/rate`      | Bearer/cookie | Rate (`like`/`end`); mutual `like` reveals profiles and creates a match   |
| `POST`   | `/api/blind-date/report`    | Bearer/cookie | End the date and submit a report with a reason                            |

Errors are returned uniformly: `{ "error": { "code": "...", "message": "..." } }`. Codes: `VALIDATION`, `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `RATE_LIMITED`, `NOT_FOUND`, `FORBIDDEN`, `BLOCKED`, `HIDDEN`, `ALREADY_MATCHED`, `ALREADY_REQUESTED`, `ALREADY_ANSWERED`, `CUPID_LIMIT`, `CUPID_DISABLED`, `BLIND_DATE_CLOSED`, `UNAUTHORIZED`, `INTERNAL`. There is no general reports API (`/api/reports`) yet; reporting is available only inside Blind Date.

### 🤔 Design Decisions

> [!IMPORTANT]
> 🔒 **Passwords** are stored only as argon2id hashes; passwords, hashes, and tokens are **not logged**.
>
> 💉 **All SQL queries are parameterized**; `.env` is in `.gitignore`, only `.env.example` is in the repository.

- **Auth rate limiting:** up to 5 registrations per hour per IP; there is currently no separate IP limit for login. After five wrong passwords for one email, that email is locked for 24 hours; the sixth attempt gets `429` with `Retry-After`; a successful login resets the counter. Counters are stored in PostgreSQL; unknown emails undergo a dummy Argon2 verification.
- 🎯 **Mutual-like race:** user pairs are serialized with `pg_advisory_xact_lock`; `UNIQUE (user_a_id, user_b_id)` + `ON CONFLICT DO NOTHING` guarantee one match per pair.
- 🚫 **Dislike after match is forbidden:** `409 ALREADY_MATCHED`. Match and message history are not deleted.
- 💘 **Cupid's Arrows:** limit of 3 per calendar week is enforced in PostgreSQL; the button in Discover appears only if arrows remain and the recipient accepts arrows. No like required. An incoming arrow is shown as an informational block in a Discover card; the accept/decline API exists, but there are no Accept/Decline buttons or separate incoming inbox in the UI yet. After a decline, another arrow is currently allowed. Charges are non-refundable; pending arrows are not cancelled on block.
- 🙈 **Blocking** removes likes and the match including message history; unblocking does not restore that data. Pending arrows and an active Blind Date are not closed on block — known limitations, see below and the audit.
- 🙈 **Hidden profile** disappears from discovery and cannot start a new Blind Date (`403 HIDDEN`), but existing conversations continue.
- 🎂 **Age 18–100** is validated both in the Zod schema and at the database level (`CHECK` on `birth_date`). The known upper-bound/time-zone defect is described in Current limitations.
- 🎭 **Blind Date:** a live matching queue respecting "Looking for" and `is_hidden = FALSE`; when no live partner is available, a demo partner (`is_demo = TRUE`) with auto-replies is used. Until mutual "Liked", the partner's profile and name are hidden; after a mutual like, a match is created and the chat history is moved to Messages. "Rate the date" is available at any time, and "End and report" is available in the header.

### 🔧 Why we use pg without ORM

For PostgreSQL access the project uses the `pg` driver without an intermediate ORM layer (Prisma, TypeORM, etc.). This is a deliberate architectural decision based on the project specifics:

#### Why pg

- **Direct work with PostgreSQL.** The `pg` driver sends SQL queries straight to the database without an additional abstraction layer. All queries are visible to the developer, simplifying debugging and optimization.
- **No ORM layer.** ORM adds an abstraction level between code and database, which can hide actual queries, hurt performance, and increase server bundle size. With `pg` there is no extra intermediate code.
- **SQL transparency.** Every query is written explicitly as a SQL string. This simplifies code review, security audits, and understanding exactly which operations are performed on data.
- **Full control over SQL.** Any PostgreSQL features can be used, including specific data types, functions, window functions, CTE, advisory locks (`pg_advisory_xact_lock`) and other advanced features that ORMs may not support or support partially.
- **Flexible transaction management.** Transactions via `pg` (`BEGIN` / `COMMIT` / `ROLLBACK`) are managed explicitly, allowing precise control over operation atomicity. All queries in one transaction run through a single connection from the pool.
- **Concurrency control.** PostgreSQL advisory locks can serialize critical sections (e.g., mutual-like races) without intermediaries.
- **Ability to explicitly optimize queries.** The developer can manually rewrite queries, add indexes, or use `EXPLAIN ANALYZE` without depending on ORM-generated SQL.
- **Alignment with educational goals.** The project is developed within an educational program, and direct SQL work helps better understand relational databases, query language, and DB principles.

#### Parameterized SQL queries

All SQL queries in the project are parameterized via PostgreSQL placeholders `$1`, `$2`, `$3` and so on. Values are passed separately from the SQL template, which eliminates SQL injection:

```typescript
// Example from server/src/services/auth.ts
await c.query('SELECT 1 FROM users WHERE email = $1', [input.email]);
```

- Values are safely substituted by the `pg` driver separately from the query text.
- User input is never concatenated directly into SQL strings.
- Parameterization protects values but does not replace safe handling of dynamic table and column names (in the project they are hardcoded in code and do not depend on user input).

#### Transactions

Transactions are used for operations requiring atomicity: registration, like/pass, message sending, match creation, blocking, Cupid's Arrows.

- `BEGIN` starts a transaction, `COMMIT` commits changes, `ROLLBACK` rolls them back on error.
- All queries in one transaction use a single PostgreSQL connection from the pool (see `server/src/db/withTx.ts`). This guarantees changes are visible only within the transaction and do not leak to other operations.
- Separate transaction queries cannot be run via `pool.query`, since each such query uses a different pool connection, breaking atomicity.
- On error, `ROLLBACK` is executed and the connection is released back to the pool.

#### SQL migrations

Migrations are stored in `server/migrations/` as separate numbered SQL files (`001_init.sql`, `002_cupid_arrows.sql`, etc.). Each file contains DDL operators (CREATE TABLE, ALTER TABLE, CREATE INDEX, etc.).

- Execution mechanism: script `server/scripts/migrate.ts` applies migrations sequentially, tracking already applied ones in the `schema_migrations` table.
- Migrations are stored in Git, allowing identical database structure reproduction across environments (development, testing, production).
- Migrations provide control over schema evolution: each structural change is a separate versioned file.

#### Drawbacks of the approach

- Need to write SQL queries manually for each operation.
- Need to manually keep queries in sync with the current database structure.
- No automatic ORM model and type generation from the database schema.
- Need to independently control and apply migrations.
- Need to work more carefully with PostgreSQL data types and their TypeScript mapping.
- Need to independently design and maintain transactions for complex operations.

Despite these trade-offs, the advantages of direct work with `pg` — transparency, control, performance, and alignment with educational goals — outweigh the drawbacks within the current project architecture.

### Current Limitations

- **Reports:** there is no general reports API/table and no "⋯" menu with "Report"/"Block" in cards and chats; reporting exists only in Blind Date.
- **Message search** works only client-side over already loaded messages, the partner name, and the last message; there is no server-side full-history search or search parameter in the API.
- **Messages** load when the page opens; the list is refreshed by polling every 6 seconds and counters every 8 seconds; there are no WebSocket updates.
- **Cupid's Arrows:** an incoming arrow is visible only as an informational block in a Discover card (if the sender's profile appears in discovery); there is no Accept/Decline UI. Pending arrows survive blocking, acceptance after blocking is not checked, and a repeat arrow after a decline is allowed.
- **Blocking and Blind Date:** blocking does not cancel an active date or remove the user from the queue; an active date can still end with a mutual `like` after blocking, creating a match and revealing the profile (confirmed defect, see the latest audit).
- **Blind Date reliability:** the waiting queue is stored in process memory (lost on restart and not multi-instance safe). Starting another date with the same pair reuses the `blind_dates` row and deletes the anonymous chat, ratings, report, and `match_id`.
- **Age 100:** due to `CHECK` and time-zone skew, a valid 100-year-old user may receive `422`; the server test `возраст 18 и 100 принимается` currently fails (`135/136`).
- **Photos:** the file is compressed to WebP in the browser and stored in PostgreSQL (`user_photos`), but `/api/photos/:userId` is public and does not check `is_hidden`/blocks; `PATCH /api/me` accepts an arbitrary external `photo_url`, which the client renders directly.
- **Auth and deployment:** there is no separate IP limit on `/api/auth/login`; `trust proxy` is not configured; the cookie uses `SameSite=Lax`; `clearCookie` does not pass `secure`/`httpOnly`; logout does not revoke an issued JWT; basic security headers and `413` handling for oversized bodies are missing (currently `500`).
- **Demo data:** demo profiles are marked `is_demo = TRUE`; passwords are taken from `SEED_DEMO_PASSWORD` or generated randomly, not stored in source files; the seed has no production guard.
- **Dependencies:** the root package still has 4 `react-router@6.30.6` advisories (3 Moderate, 1 High) until the major migration to 7.x; `yarn audit` is not part of CI. The server package is clean under `yarn audit`.

---

## 🏗️ Infrastructure

### 📦 Package Manager

**Yarn Classic** (`1.22.22` in the local audit). The root frontend and `server/` are separate packages with their own `yarn.lock`; Yarn Workspaces are not configured. Install dependencies in both folders separately. CI runs `yarn install --frozen-lockfile` in each part.

### 🟢 Node.js

The minimum version is pinned in `engines` in `server/package.json`: `^20.19.0 || >=22.12.0`. CI uses Node 24; the local 2026-12-26 audit ran on Node `26.12.0`.

### 🔷 TypeScript

Strict configuration (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) in both frontend and backend. TypeScript 7.x is installed (per lockfiles: `7.0.2` in the frontend and `7.1.2` on the server). `typecheck` commands (`tsc --noEmit`) are added in both root `package.json` and `server/package.json`.

### ⚡ Bundler

**Vite 6.4.6** is used for the frontend: fast dev server and production build via `vite build`. Commands are in root `package.json` `scripts`: `dev`, `build` (with type checking first), `preview`, `typecheck`. In `server/package.json`, the dev dependency `vite` is pinned to `8.4.4` for the Vitest environment.

Local connection: `vite.config.ts` proxies `/api` to `http://localhost:3000`; the client (`src/api.ts`) sends requests with `credentials: "include"` and uses the httpOnly cookie. For published versions, set `VITE_API_URL` (API root, e.g. `https://host/api`); template is `.env.example` in the root. Login and registration create the user in PostgreSQL, Discover reads `/api/discover`, arrows use `/api/cupid`, profile and settings use `/api/me`, and Blind Date uses `/api/blind-date`.

### 🤖 CI

GitHub Actions (`.github/workflows/ci.yml`) runs on push to all branches and pull requests to `main`:

- 🖥️ **frontend**: `yarn install --frozen-lockfile`, `yarn lint`, `yarn format:check`, `yarn typecheck`, `yarn test`, `yarn build` (Node 24);
- ⚙️ **server**: `yarn install --frozen-lockfile`, `yarn typecheck`, `yarn build`, and `yarn test:coverage` against a PostgreSQL 16 service container (Node 24). Coverage report is saved as a CI artifact.
- 🐍 **sql-lint**: `python -m sqlfluff lint server/migrations` against `requirements-sqlfluff.txt` (SQLFluff 4.6.1, PostgreSQL dialect). Runs on push and PR to `main`.

There is no `yarn audit` step in CI.

---

## 🧪 Testing

Frontend tests use **Vitest 4.1.12**, **jsdom 31.3.0**, and **Testing Library**. Server integration tests use **Vitest 4.1.12 + Supertest**. `server/tests/globalSetup.ts` prepares the test database and applies migrations; before each server test, `TRUNCATE ... RESTART IDENTITY CASCADE` is run.

### Frontend checks (from repository root)

```bash
yarn lint
yarn format:check
yarn typecheck
yarn test
yarn test:watch
yarn build
```

> [!TIP]
> ✅ **Covered:** authentication (including cookie and logout), reference data, profile, discovery, likes, matches, messages, Cupid's Arrows, blocks, Blind Date, validation schemas, and seeds.

Snapshot on 2026-12-26: `yarn lint` — 97 files, `yarn format:check` — 100 files, `yarn test` — 14 files / 76 of 76 tests passed, `yarn typecheck` and `yarn build` pass (Vite 6.4.6, 54 modules). There is no separate `test:coverage` script in the root.

### Backend tests (from `server/`)

```bash
yarn test            # full suite
yarn test:coverage   # tests with coverage report
yarn test:watch      # watch mode
```

Snapshot on 2026-12-26 (temporary PostgreSQL, TZ `Asia/Yekaterinburg`): `yarn typecheck` and `yarn build` pass; `yarn test` — 14 files, **135 of 136 tests**, failing at `tests/auth.test.ts > POST /api/auth/register > возраст 18 и 100 принимается` (`expected 201, got 422`) due to NEW-01. The report was produced despite the failure with `yarn test:coverage --coverage.reportOnFailure`: statements 95.81% (756/789), branches 91.42% (480/525), functions 98.61% (142/144), lines 97.60% (692/709). `yarn test:coverage` uses the Vitest V8 provider; output is printed to the terminal and saved in `coverage/` as HTML and JSON Summary. Coverage is not committed to Git. Server `yarn audit` reports 0 vulnerabilities; root reports 4 `react-router@6.30.6` advisories (3 Moderate, 1 High).

The common linter and formatter is **Biome**. `yarn lint` checks sources of both parts, `yarn format:check` verifies formatting, and `yarn format` applies it. Audit reports and archive links are stored in [`docs/audits/`](docs/audits/README.md); the current snapshot is [`docs/audits/2026-12-26-comprehensive-audit.md`](docs/audits/2026-12-26-comprehensive-audit.md).

---

## 🧪 Test account for the demo

After `yarn migrate && yarn seed` in `server/`, the following fictional training accounts are available (local demo only). Demo account passwords are taken from the `SEED_DEMO_PASSWORD` environment variable (see `.env.example`) or generated randomly if the variable is not set — they are not stored in source files:

| Email | What it shows |
| --- | --- |
| `demo@example.com` | Main presentation profile: profiles in Discover, 3 mutual matches with chat history in Likes and Campfire, 3 incoming Cupid's Arrows (shown as informational blocks in Discover cards, with no accept/decline buttons in the UI yet) |
| `yulia@example.com` | Second live account: already liked `demo@example.com`, so liking her from the demo account creates a match immediately; useful for showing a chat from two browsers |

Other demo profiles (Anna, Igor, Maria, Pavel, Olga, Sergey) are listed in [`server/seeds/001_demo.ts`](server/seeds/001_demo.ts). All demo profiles are marked `is_demo = TRUE` and can be selected as auto-replying partners in Blind Date. There is no auto-login or user override: sign in manually with the desired account to see its data; if another name is shown, log out (or clear the `blizko_session` cookie) and sign in again. The seed is idempotent. Passwords are not stored in source files — do not use generated passwords on a production database.

## ✅ Demo Checklist

The manual demo checklist is in [spec.md](spec.md), section "Demo verification checklist": registration and repeat login, profile completion, profile discovery, likes and matches, message search, hidden profile, blocking, and independent demo in another browser. Also check Cupid's Arrows and Blind Date while keeping [Current Limitations](#current-limitations) and the latest audit in mind.

---

## 🛟 Technical Support

If you found a bug, have a question about the service, or want to suggest an improvement, contact us on Telegram: [@blizko_supp](https://t.me/blizko_supp).

We do not publish support hours or a guaranteed response time: this is an educational project and support is provided on a best-effort basis. Please do not send passwords, tokens, or other secrets to support.

---

## 📊 Audit Status

| Report                                                      | Revision  | Status              | Tracking |
| ----------------------------------------------------------- | --------- | ------------------- | -------- |
| [Comprehensive audit 2026-12-26](docs/audits/2026-12-26-comprehensive-audit.md) | `97f0105` | Current snapshot    | —        |
| [Comprehensive audit 2026-12-23](docs/audits/2026-12-23-comprehensive-audit.md) | `be8ce37` | Historical snapshot | —        |

The 2026-12-19 reports were consolidated into the 2026-12-23 audit and preserved in its history; archive index — [`docs/audits/README.md`](docs/audits/README.md).

---

<p align="center">
  🌸 Made with care and ❤️ at HSE University, Perm, by student team RIS25-1 / RIS25-2.
</p>

<p align="center">
  <img src="https://api.dicebear.com/7.x/notionists/svg?seed=BlizkoTeam&backgroundColor=fce7f3&clothingColor=fca5a5&hairColor=fcd34d&facialHairColor=000000&skinColor=d2a177" width="100" height="100" alt="Blizko team" />
  <img src="https://api.dicebear.com/7.x/notionists/svg?seed=BlizkoLove&backgroundColor=e0e7ff&clothingColor=a78bfa&hairColor=2dd4bf&facialHairColor=000000&skinColor=d2a177" width="100" height="100" alt="Love for code" />
</p>

> 💘 Made with ❤️ at HSE University, Perm, by student team RIS25-1 / RIS25-2.
