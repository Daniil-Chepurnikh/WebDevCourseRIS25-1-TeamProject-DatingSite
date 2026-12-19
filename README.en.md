# Blizko Dating App

[Русская версия](README.md)

> 💘 **Blizko** is an educational dating app with user profiles, discovery filters, likes, matches, and private messages.

**Team:** RIS25-1, RIS25-2, HSE University, Perm

> [!IMPORTANT]
> The Discover section is available after completing the required profile fields.
>
> Disliking a match is not allowed. Hiding a profile removes it from discovery but does not prevent conversations in existing chats.

## About

Blizko is a student web development project. The frontend is a React single-page application in `src/`; the REST API and PostgreSQL integration are in `server/`.

The interface is currently in Russian. See [intent.md](intent.md) for the project brief and [spec.md](spec.md) for the original product specification. Some specified features are not implemented yet; see [Current limitations](#current-limitations).

## Frontend

- React 18, TypeScript, Vite, and React Router DOM 6.
- Entry point: `src/main.tsx`; reusable UI components are in `src/components/`, and pages are in `src/pages/`.
- The app uses component state with React hooks; there is no shared client-side cache or automatic chat refresh.
- Styles are in `src/styles.css`. The layout adapts to mobile screens and respects `prefers-reduced-motion`.
- Forms and controls include accessibility labels, keyboard interaction, and visible `:focus-visible` states.

### Routes

| Path | Page |
| --- | --- |
| `/` | Landing page |
| `/login`, `/register` | Sign in and registration |
| `/app` | Discover |
| `/app/likes` | Likes |
| `/app/campfire` | Campfire |
| `/app/messages` | Messages |
| `/app/profile` | My profile |
| `/app/settings` | Settings |

Profile registration, profile and settings updates, discovery, messages, and Cupid's Arrows use the server API. Likes and Campfire currently use local demo data.

## Backend

The backend uses Node.js 20+, TypeScript strict mode, Express 4, PostgreSQL, `pg` (no ORM), Zod, Argon2id, and JWT. See [server/README.md](server/README.md) for the full backend guide.

### Local development

Requirements: Node.js 20+ and Yarn. A local PostgreSQL instance is required; Docker Compose can start PostgreSQL 16.

```bash
# From the repository root
yarn install
yarn dev
```

In another terminal:

```bash
cd server
cp .env.example .env
# Set DATABASE_URL, TEST_DATABASE_URL, and a private JWT_SECRET.
docker compose up -d db
yarn install
yarn migrate
yarn seed
yarn dev
```

The Vite development server proxies `/api` to `http://localhost:3000`. If Docker is unavailable, create the `blizko` and `blizko_test` PostgreSQL databases and configure the connection strings in `server/.env`.

Useful root commands:

| Command | Description |
| --- | --- |
| `yarn dev` | Start the frontend development server |
| `yarn typecheck` | Type-check the frontend |
| `yarn build` | Type-check and build the frontend |

Useful server commands, run from `server/`:

| Command | Description |
| --- | --- |
| `yarn dev` | Start the API with `tsx watch` |
| `yarn typecheck` | Type-check the server |
| `yarn build` | Build the server |
| `yarn migrate` | Apply database migrations |
| `yarn seed` | Insert demo data |
| `yarn test` | Run the integration tests |
| `yarn test:coverage` | Run tests and generate coverage reports |

## API

Protected routes accept either `Authorization: Bearer <JWT>` or the `blizko_session` httpOnly cookie. The browser client uses the cookie and sends requests with `credentials: "include"`.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register an account and profile |
| `POST` | `/api/auth/login` | Sign in; returns a JWT and sets a cookie |
| `POST` | `/api/auth/logout` | Clear the browser cookie |
| `GET` | `/api/reference` | List cities and interests |
| `GET`, `PATCH` | `/api/me` | Read or update the current profile |
| `POST` | `/api/me/heartbeat` | Update the last-seen timestamp |
| `GET` | `/api/discover` | Discover profiles with server-side filters and keyset pagination |
| `POST` | `/api/likes` | Like or pass on a profile |
| `GET` | `/api/matches` | List matches |
| `GET` | `/api/matches/:id` | Read match details |
| `GET`, `POST` | `/api/matches/:id/messages` | Read or send chat messages |
| `GET`, `POST` | `/api/cupid` | Read incoming Cupid's Arrows or send one |
| `POST` | `/api/cupid/:id/accept` | Accept an arrow and create a match |
| `POST` | `/api/cupid/:id/decline` | Decline an arrow |
| `POST` | `/api/blocks` | Block a user |
| `DELETE` | `/api/blocks/:blocked_id` | Remove a block |

Discovery query parameters include `city_id`, `min_age`, `max_age`, `any_age`, `gender`, `interest_id`, `goal`, `limit`, and `cursor`. Filtering is performed by the server before pagination. Public discovery responses include age, not the exact date of birth.

## Security and behavior

- Passwords are stored as Argon2id hashes. SQL queries are parameterized, and credentials are not stored in browser `localStorage`.
- Login is limited to 20 requests per 15 minutes per IP; registration is limited to 5 requests per hour per IP. Five failed password attempts temporarily lock an email for 15 minutes. Unknown emails undergo a dummy Argon2 verification.
- Rate-limit counters are stored in PostgreSQL. `429` responses include `Retry-After`.
- JWTs expire after seven days. Logging out clears the browser cookie; Bearer tokens cannot be revoked before expiry.
- The production cookie is `Secure` and uses `SameSite=Lax`. Hosting the frontend and API on different sites may prevent the browser from sending it. Prefer same-site deployment or carefully configure and test cross-site cookies and CSRF protection.
- Behind a reverse proxy, configure trust only for known proxy addresses so IP-based limits use the client IP safely.
- Demo seeds contain publicly known passwords. Do not use them in a production database without isolating demo accounts.
- A block removes likes and the match, including its message history. Unblocking does not restore that data.
- Cupid's Arrows are limited to three per calendar month and are charged when sent. Sending another arrow after a previous one was declined is currently allowed. Accepting a pending arrow does not currently re-check whether either participant has blocked the other.

Dated audit snapshots and their tracking issues are listed in the [audit index](docs/audits/README.md).

## Current limitations

- Blind Date and report-submission flows are not implemented.
- Likes and Campfire display local demo data rather than matches loaded from the API.
- Chats load messages when the page opens; there is no polling or WebSocket-based live refresh.
- Profile photos currently use a temporary browser `blob:` URL instead of persistent file storage.
- Focused frontend tests use Vitest, jsdom, and Testing Library. The backend integration suite requires a working PostgreSQL test database.

## Testing and CI

Run frontend checks from the repository root:

```bash
yarn lint
yarn format:check
yarn typecheck
yarn test
yarn build
```

Backend integration tests use Vitest and Supertest. From `server/`, run `yarn typecheck`, `yarn build`, or `yarn test:coverage`. `server/tests/globalSetup.ts` prepares the test database and applies migrations; PostgreSQL must be available and `TEST_DATABASE_URL` configured.

GitHub Actions runs lint and format checks, frontend type checking, tests and build, plus server type checking, build, and coverage tests against PostgreSQL 16.

## License and privacy

This is an educational project. Use fictional test data and a dedicated test password. Do not put real personal data, passwords, tokens, or secrets in source code or browser storage. The team writes the Terms of Service and Privacy Policy.
