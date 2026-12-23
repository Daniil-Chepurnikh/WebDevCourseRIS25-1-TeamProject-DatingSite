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
  <b>An educational dating app with user profiles, discovery filters, likes, matches, and private messages.</b>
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
> A **hidden profile** disappears from discovery, but its chat history remains readable.

---

## 📑 Table of Contents

- [📖 About](#about)
- [🖥️ Frontend](#frontend)
  - [⚛️ React](#react)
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
- [🏗️ Infrastructure](#infrastructure)
  - [📦 Package Manager](#package-manager)
  - [🟢 Node.js](#nodejs)
  - [🔷 TypeScript](#typescript)
  - [⚡ Bundler](#bundler)
  - [🤖 CI](#ci)
- [🧪 Testing](#testing)
- [✅ Demo Checklist](#demo-checklist)
- [📊 Audit Status](#audit-status)

---

## 📖 About

Blizko is a student web development project. The frontend is a React single-page application in `src/`; the REST API and PostgreSQL integration are in `server/`.

The interface is currently in Russian. See [intent.md](intent.md) for the project brief and [spec.md](spec.md) for the original product specification. Some specified features are not implemented yet; see [Current limitations](#current-limitations).

| Document                  | Description                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------- |
| 📝 [intent.md](intent.md) | Project brief: problem, target audience, constraints                                     |
| 📘 [spec.md](spec.md)     | Final v3 specification: architecture, routes, auth, discovery, likes, messages, settings |
| 🤖 [AGENTS.md](AGENTS.md) | Repository rules and instructions for team members and AI agents                         |

---

## 🖥️ Frontend

### ⚛️ React

**React 18** single-page application. Entry point `src/main.tsx` mounts `App` in `#root`. Components live in `src/components/` (Avatar, Icon, Layout, Logo, Tile) and pages in `src/pages/` (Landing, Auth, Dating, Likes, Messages, Profile, Settings, Campfire).

All screens use the server API and PostgreSQL: registration, profile, settings, discovery, likes, Campfire, messages, and Cupid's Arrows. Client-side fake data has been removed; demo profiles are created by server migrations and seeds.

> [!IMPORTANT]
> ✅ **Strict typing** across all files: `strict`, `noUnusedLocals`, `noUnusedParameters` are enabled. Type checking is a required part of the build.

### 🧭 Routing

Uses `react-router-dom` 6. Routes:

| Path                  | Page                              |
| --------------------- | --------------------------------- |
| `/`                   | Landing page (`Landing`)          |
| `/login`, `/register` | Sign in and registration (`Auth`) |
| `/app`                | Discover (`Dating`)               |
| `/app/likes`          | Likes (`Likes`)                   |
| `/app/campfire`       | Campfire (`Campfire`)             |
| `/app/messages`       | Messages (`Messages`)             |
| `/app/profile`        | My profile (`Profile`)            |
| `/app/settings`       | Settings (`Settings`)             |

Unknown routes redirect to the landing page via a catch-all `Route`, so a typo in the URL never leaves the user on a blank page.

### 🔄 State

No external state manager: state lives in components via `useState` (discovery filters, active conversation, message draft, profile editing). Data is loaded from the REST API; there is no shared client cache or automatic chat refresh yet.

### 🎨 Styling

Styles are in a single `src/styles.css` with design tokens in `:root` (base palette: warm light background + ink + rose accent; separate token sets cover the dark theme, high contrast, and colorblind-friendly modes). **CSS Grid** is used for the app layout and card grids; **Flexbox** for panels, buttons, and chats.

📱 **Responsiveness:** on tablets and phones, the sidebar becomes a bottom panel, grids collapse into a single column.

🎬 **Animations** (smooth button transitions, animated toggles in settings) are disabled when `prefers-reduced-motion: reduce`.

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
- The layout is designed for text scale up to 200% and 320 CSS px width, **however full scale verification requires manual browser testing** on all pages (`/`, `/login`, `/register`, `/app`, `/app/likes`, `/app/messages`, `/app/profile`, `/app/settings`, `/app/campfire`);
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

The backend lives in [`server/`](server/README.md): Node.js + TypeScript (strict), Express 5, PostgreSQL 16, no ORM.

> [!TIP]
> 📚 Full backend documentation, design decisions, and security section — in [`server/README.md`](server/README.md).

### 🧱 Stack

| Component     | Technology                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------- |
| 🟢 Runtime    | Node.js >= 20, TypeScript strict                                                                |
| 🚂 Framework  | Express 5, PostgreSQL 16 (`pg` driver with pool)                                                |
| 🔐 Security   | `argon2` (argon2id) for passwords, `jsonwebtoken` (HS256) for sessions                          |
| ✅ Validation | `zod` for validation, `date-fns` for age calculation                                            |
| 🗄️ Database   | Migrations (`server/migrations/`), seeds (`server/seeds/`), integration tests (`server/tests/`) |

### 🚀 Quick Start

```bash
cd server
cp .env.example .env
# Edit DATABASE_URL, TEST_DATABASE_URL, and JWT_SECRET

docker compose up -d db      # PostgreSQL 16, if Docker is available
yarn install
yarn migrate                # migrations, tracked in schema_migrations
yarn seed                   # idempotent demo data
yarn dev                    # http://localhost:3000
```

If Docker is unavailable, any local PostgreSQL 16+ works: create databases `blizko` and `blizko_test` and point to them in `.env`.

### 🔌 API

Protected routes accept either `Authorization: Bearer <JWT>` or the `blizko_session` httpOnly cookie (set by login/registration; the browser client uses the cookie).

| Method   | Path                        | Auth          | Description                                   |
| -------- | --------------------------- | ------------- | --------------------------------------------- |
| `POST`   | `/api/auth/register`        | —             | Register an account and profile (transaction) |
| `POST`   | `/api/auth/login`           | —             | Sign in; returns JWT and sets cookie          |
| `POST`   | `/api/auth/logout`          | —             | Clear browser cookie                          |
| `GET`    | `/api/reference`            | —             | List cities and interests                     |
| `GET`    | `/api/me`                   | Bearer/cookie | Read profile, city, interests                 |
| `PATCH`  | `/api/me`                   | Bearer/cookie | Update profile / hide profile                 |
| `POST`   | `/api/me/heartbeat`         | Bearer/cookie | Update `last_seen_at`                         |
| `GET`    | `/api/discover`             | Bearer/cookie | Filtered profiles with keyset pagination      |
| `POST`   | `/api/likes`                | Bearer/cookie | Like or pass on a profile (transaction)       |
| `GET`    | `/api/matches`              | Bearer/cookie | List matches with online status               |
| `GET`    | `/api/matches/:id`          | Bearer/cookie | Match header + online                         |
| `GET`    | `/api/matches/:id/messages` | Bearer/cookie | Message history                               |
| `POST`   | `/api/matches/:id/messages` | Bearer/cookie | Send a message (transaction)                  |
| `GET`    | `/api/cupid`                | Bearer/cookie | Arrow balance + incoming arrows               |
| `POST`   | `/api/cupid`                | Bearer/cookie | Send an arrow (transaction)                   |
| `POST`   | `/api/cupid/:id/accept`     | Bearer/cookie | Accept an arrow, open chat                    |
| `POST`   | `/api/cupid/:id/decline`    | Bearer/cookie | Decline an arrow                              |
| `POST`   | `/api/blocks`               | Bearer/cookie | Block a user (transaction)                    |
| `DELETE` | `/api/blocks/:blocked_id`   | Bearer/cookie | Remove a block                                |

Errors are returned uniformly: `{ "error": { "code": "...", "message": "..." } }`. Codes: `VALIDATION`, `EMAIL_TAKEN`, `INVALID_CREDENTIALS`, `RATE_LIMITED`, `NOT_FOUND`, `FORBIDDEN`, `BLOCKED`, `HIDDEN`, `ALREADY_MATCHED`, `ALREADY_REQUESTED`, `ALREADY_ANSWERED`, `CUPID_LIMIT`, `CUPID_DISABLED`, `UNAUTHORIZED`, `INTERNAL`.

### 🤔 Design Decisions

> [!IMPORTANT]
> 🔒 **Passwords** are stored only as argon2id hashes; passwords, hashes, and tokens are **not logged**.
>
> 💉 **All SQL queries are parameterized**; `.env` is in `.gitignore`, only `.env.example` is in the repository.

- **Auth rate limiting:** up to 20 login attempts per 15 minutes per IP, up to 5 registrations per hour per IP; after five wrong passwords, an email is locked for 15 minutes. Counters are stored in PostgreSQL; unknown emails undergo a dummy Argon2 verification.
- 🎯 **Mutual-like race:** user pairs are serialized with `pg_advisory_xact_lock`; `UNIQUE (user_a_id, user_b_id)` + `ON CONFLICT DO NOTHING` guarantee one match per pair.
- 🚫 **Dislike after match is forbidden:** `409 ALREADY_MATCHED`. Match and message history are not deleted.
- 💘 **Cupid's Arrows:** limit of 3 per calendar month is enforced in PostgreSQL; the button in Discover appears only if arrows remain and the recipient accepts arrows. No like required. Arrow appears in Messages; acceptance creates a match; charge is non-refundable. After a decline, a repeat arrow is currently allowed.
- 🙈 **Blocking** removes likes and the match including message history. Unblocking does not restore that data.
- 🙈 **Hidden profile** disappears from discovery, but conversations in already opened chats continue.
- 🎂 **Age 18–100** is validated both in the Zod schema and at the database level (`CHECK` on `birth_date`).

### Current limitations

- Blind Date and report submission are not implemented yet.
- Chats load messages when the page opens; no polling or WebSocket live refresh yet.
- Profile photos currently use a temporary browser `blob:` URL instead of persistent file storage.
- When publishing frontend and API on different sites, auth must be verified separately: the cookie uses `SameSite=Lax`.

---

## 🏗️ Infrastructure

### 📦 Package Manager

**Yarn Classic**. The root frontend and `server/` are separate packages with their own `yarn.lock`; Yarn Workspaces are not configured. Install dependencies in both folders separately. CI runs `yarn install --frozen-lockfile` in each part.

### 🟢 Node.js

Minimum version is pinned in `engines` in `server/package.json`: `>=20`. Tested on 20 and 24.

### 🔷 TypeScript

Strict configuration (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) in both frontend and backend. `typecheck` commands (`tsc --noEmit`) are added in both root `package.json` and `server/package.json`.

### ⚡ Bundler

**Vite** for the frontend: fast dev server and production build via `vite build`. Commands are in root `package.json` `scripts`: `dev`, `build` (with type checking first), `preview`, `typecheck`.

Local connection: `vite.config.ts` proxies `/api` to `http://localhost:3000`; the client (`src/api.ts`) sends requests with `credentials: "include"` and uses the httpOnly cookie. For published versions, set `VITE_API_URL` (API root, e.g. `https://host/api`); template is `.env.example` in the root. Login and registration create the user in PostgreSQL, Discover reads `/api/discover`, arrows use `/api/cupid`, profile and settings use `/api/me`.

### 🤖 CI

GitHub Actions (`.github/workflows/ci.yml`) runs on push to all branches and pull requests to `main`:

- 🖥️ **frontend**: `yarn install --frozen-lockfile`, `yarn lint`, `yarn format:check`, `yarn typecheck`, `yarn test`, `yarn build`;
- ⚙️ **server**: `yarn install --frozen-lockfile`, `yarn typecheck`, `yarn build`, and `yarn test:coverage` against a PostgreSQL 16 service container. Coverage report is saved as a CI artifact.

---

## 🧪 Testing

Frontend tests use **Vitest**, **jsdom**, and **Testing Library**. Server integration tests use **Vitest + Supertest**. `server/tests/globalSetup.ts` prepares the test database and applies migrations; before each server test, `TRUNCATE ... RESTART IDENTITY CASCADE` is run.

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
> ✅ **Covered:** authentication (including cookie and logout), reference data, profile, discovery, likes, matches, messages, Cupid's Arrows, blocks, validation schemas, and seeds.

### Backend tests (from `server/`)

```bash
yarn test            # full suite
yarn test:coverage   # tests with coverage report
yarn test:watch      # watch mode
```

`yarn test:coverage` uses the Vitest V8 provider. Output is printed to the terminal and saved in `coverage/` as HTML and JSON Summary. Coverage is not committed to Git.

The common linter and formatter is **Biome**. `yarn lint` checks sources of both parts, `yarn format:check` verifies formatting, and `yarn format` applies it. Audit reports and issue links are stored in [`docs/audits/`](docs/audits/README.md).

---

## 🧪 Test account for the demo

After `yarn migrate && yarn seed` in `server/`, the following fictional training accounts are available (local demo only):

| Email | Password | What it shows |
| --- | --- | --- |
| `demo@example.com` | `demo1234` | Main presentation profile: profiles in Discover, 3 mutual matches with chat history in Likes and Campfire, 3 incoming Cupid's Arrows in Messages |
| `yulia@example.com` | `yulia1234` | Second live account: already liked `demo@example.com`, so liking her from the demo account creates a match immediately; useful for showing a chat from two browsers |

Other demo profiles (Anna, Igor, Maria, Pavel, Olga, Sergey) and their passwords are listed in [`server/seeds/001_demo.ts`](server/seeds/001_demo.ts). There is no auto-login or user override: sign in manually with the desired account to see its data; if another name is shown, log out (or clear the `blizko_session` cookie) and sign in again. The seed is idempotent. Do not use these passwords on a production database.

## ✅ Demo Checklist

The manual demo checklist is in [spec.md](spec.md), section "Demo verification checklist": registration and repeat login, profile completion, profile discovery, likes and matches, message search, hidden profile, blocking, and independent demo in another browser.

---

## 📊 Audit Status

| Report                        | Revision  | Status              | Tracking                  |
| ----------------------------- | --------- | ------------------- | ------------------------- |
| Security review               | `03235c1` | Historical snapshot | [#39](#)                  |
| Security review follow-up     | `a69b6bd` | Current snapshot    | [#39](#)                  |
| Code cleanup review           | `cef4cc2` | Historical snapshot | [#40](#)                  |
| Project recommendations       | `7de36d7` | Historical snapshot | [#39][#40][#45][#46][#47] |
| Dependency vulnerability scan | `7dac260` | Current snapshot    | —                         |

---

<p align="center">
  🌸 Made with care and ❤️ at HSE University, Perm, by student team RIS25-1 / RIS25-2.
</p>

<p align="center">
  <img src="https://api.dicebear.com/7.x/notionists/svg?seed=BlizkoTeam&backgroundColor=fce7f3&clothingColor=fca5a5&hairColor=fcd34d&facialHairColor=000000&skinColor=d2a177" width="100" height="100" alt="Blizko team" />
  <img src="https://api.dicebear.com/7.x/notionists/svg?seed=BlizkoLove&backgroundColor=e0e7ff&clothingColor=a78bfa&hairColor=2dd4bf&facialHairColor=000000&skinColor=d2a177" width="100" height="100" alt="Love for code" />
</p>

> 💘 Made with ❤️ at HSE University, Perm, by student team RIS25-1 / RIS25-2.
