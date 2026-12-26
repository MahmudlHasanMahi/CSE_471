# Bazar

Bazar is a grocery price comparison platform for consumers in Bangladesh. The long-term product collects prices from shops, customer purchases, and public retail sites, then provides price comparison, shopping plans, price history, alerts, and route planning.

This repository currently contains the application foundation: authentication, roles, profiles, role-based page routing, a Gemini-powered receipt scanner, a purchase-post form, and the Docker/Postgres development environment. The full product specification and target database schema live in [AGENTS.md](./AGENTS.md).

## Tech stack

| Layer      | Technology                                                                           |
| ---------- | ------------------------------------------------------------------------------------ |
| Frontend   | React, Vite (multi-page), Material UI, React Router, TanStack Query, Axios           |
| Backend    | NestJS in JavaScript (Babel decorators), two services: `core-api` and `auth-service` |
| Database   | PostgreSQL 17 with Prisma ORM, separate `auth` and `core` schemas                    |
| AI         | Google Gemini via `@google/genai` for receipt extraction                             |
| Deployment | Docker Compose                                                                       |

## Architecture

```text
Browser
  |-- http://localhost:5173   Vite dev server (React MPA)
  |-- http://localhost:3000   core-api (NestJS, /api, also serves built frontend)
          |
          |-- /api/auth/*  ---------------------------> auth-service :3001
          |-- /api/internal/profiles <----------------- auth-service (server-to-server)
          |
  auth-service :3001  --> PostgreSQL schema "auth"
  core-api    :3000  --> PostgreSQL schema "core"
```

Key points:

- **One database, two schemas.** Auth owns `users`, `roles`, `password_credentials`, `oauth_accounts`, and `refresh_tokens`. Core owns `profiles` and all future application data. Each service has its own Prisma schema, generated client, and migrations.
- **No cross-schema foreign keys.** `core.profiles.id` has the same value as `auth.users.id`, but Auth sends that id to Core through the internal API. Core never generates profile ids and takes the current user id only from the verified JWT `sub`.
- **One public backend entry point.** The browser talks to `core-api` on port 3000. Core proxies `/api/auth/*` to `auth-service` on port 3001, forwarding cookies and authorization headers. Port 3001 is exposed for debugging only.
- **The frontend is a Vite MPA.** Pages are `home`, `login`, `register`, `community`, and `seller`; React Router handles nested client-side routes inside each page. Vite has a custom fallback so deep links such as `/community/make-post` load the correct page.
- **Core serves the built frontend.** The frontend container runs `npm run build` and writes `frontend/dist`. Compose mounts that directory read-only into `core-api` at `/app/public`, so `http://localhost:3000` serves the built pages and applies server-side auth/role redirects. Use `http://localhost:5173` for Vite hot reload during development, but remember that the Vite server serves pages directly and does not apply the Core page guards. Test access control through port 3000.
- **Auth uses httpOnly cookies.** Access and refresh tokens are set as `bazar_access_token` and `bazar_refresh_token`. Refresh tokens rotate on every refresh and reuse revokes the whole token family.

## Repository layout

```text
.
├── AGENTS.md                  Product requirements and target database schema
├── docker-compose.yml         Frontend, core-api, auth-service, PostgreSQL
├── .env.example               Sanitized environment template
├── backend
│   ├── apps
│   │   ├── auth-service
│   │   │   ├── prisma/        Auth schema and migrations
│   │   │   ├── seed/          Roles and test users
│   │   │   └── src/auth/      Register, login, refresh, logout, JWT helpers
│   │   └── core-api
│   │       ├── prisma/        Core schema and migrations
│   │       └── src/           Auth guard, profiles, posts, receipt scanning
│   └── package.json           Backend scripts, Prisma commands, shared deps
└── frontend
    ├── home/ login/ register/ community/ Seller/   Vite MPA entry points
    ├── src/api/               Axios clients and session hooks
    ├── src/components/        Shared UI and purchase-post form
    ├── src/pages/             Page shells and route components
    ├── src/routes/            Community and seller routes
    └── vite.config.js         MPA inputs, deep-link fallback, /api proxy
```

## Prerequisites

- Git
- Docker Desktop or Docker Engine with Docker Compose
- Optional for local development: Node.js 22 and npm
- Optional for receipt scanning: a Gemini API key

## Environment setup

Create the root environment file once:

```bash
cp .env.example .env
```

Edit `.env` and set real values for the secrets. Generate secure values with:

```bash
openssl rand -hex 32
```

| Variable                  | Purpose                                                                       |
| ------------------------- | ----------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`       | PostgreSQL password. Compose also uses it in the database URLs.               |
| `AUTH_DATABASE_URL`       | Auth Prisma URL for local CLI use (`localhost:5432`, schema `auth`).          |
| `CORE_DATABASE_URL`       | Core Prisma URL for local CLI use (`localhost:5432`, schema `core`).          |
| `AUTH_SERVICE_URL`        | Core-to-auth URL. Compose overrides it to `http://auth-service:3001`.         |
| `CORE_SERVICE_URL`        | Auth-to-core URL. Compose overrides it to `http://core-api:3000`.             |
| `INTERNAL_SERVICE_SECRET` | Shared secret for `POST /api/internal/profiles`. Must match in both services. |
| `JWT_ACCESS_SECRET`       | HS256 secret for access tokens. Shared by Auth and Core.                      |
| `JWT_REFRESH_SECRET`      | HS256 secret for refresh tokens. Used only by Auth.                           |
| `JWT_ACCESS_TTL_SECONDS`  | Access-token lifetime. Defaults to 900 seconds (15 minutes).                  |
| `JWT_REFRESH_TTL_SECONDS` | Refresh-token lifetime. Defaults to 2592000 seconds (30 days).                |
| `GEMINI_API_KEY`          | Gemini API key. Receipt scanning is unavailable without it.                   |
| `GEMINI_MODEL`            | Gemini model id. `.env.example` uses `gemini-3.5-flash-lite`.                 |
| `SEED_TEST_PASSWORD`      | Password assigned to seeded test users. Seed fails if it is missing.          |

Important environment rules:

- The **root `.env` is the only canonical env file** for the application. It is gitignored. Never commit real secrets.
- Compose injects the root `.env` into all backend services and overrides database hosts from `localhost` to `database`.
- For local Prisma commands, scripts load `../.env` from the `backend` directory. If your IDE or a tool expects `backend/.env`, create a local symlink: `ln -s ../.env backend/.env`. That symlink is gitignored.
- Changing `JWT_ACCESS_SECRET` invalidates existing access cookies. Changing `INTERNAL_SERVICE_SECRET` requires restarting both backend services.
- Optional cookie settings supported by the auth service: `COOKIE_SECURE=true` and `COOKIE_SAME_SITE` (`lax`, `strict`, or `none`). Cookies are automatically `Secure` when `NODE_ENV=production`.

## Run with Docker

```bash
docker compose up --build
```

On startup:

1. PostgreSQL starts and becomes healthy.
2. `auth-service` applies both Prisma migrations, seeds roles and test users, then starts in watch mode.
3. `core-api` starts in watch mode and mounts the built frontend.
4. `frontend` builds `frontend/dist` and starts the Vite dev server.

| Service        | URL                   | Notes                                            |
| -------------- | --------------------- | ------------------------------------------------ |
| Frontend (dev) | http://localhost:5173 | Vite hot reload                                  |
| Core API       | http://localhost:3000 | `/api`, built pages, auth proxy                  |
| Auth service   | http://localhost:3001 | Debug/direct access; browser normally uses proxy |
| PostgreSQL     | localhost:5432        | Database `bazar_db`, schemas `auth` and `core`   |

### Test users

The seed is idempotent and runs automatically every time `auth-service` starts. It also resets these users' passwords to `SEED_TEST_PASSWORD`.

| Email                 | Role     | Lands on      |
| --------------------- | -------- | ------------- |
| `seller@gmail.com`    | `seller` | `/seller/`    |
| `community@gmail.com` | `member` | `/community/` |
| `admin@gmail.com`     | `admin`  | `/home/`      |

The password is the value of `SEED_TEST_PASSWORD`; `.env.example` uses `Password123!`. The customer role is named `member`, not `customer`.

### Useful Docker commands

```bash
# Follow all logs
docker compose logs -f

# Follow one service
docker compose logs -f core-api

# Restart after backend dependency changes
docker compose restart core-api auth-service

# Run the seed manually
docker compose exec auth-service node apps/auth-service/seed/seed.js

# Open a shell in a service
docker compose exec core-api sh

# Stop containers, keep database and node_modules volumes
docker compose down

# Stop and delete all volumes, including the database
docker compose down -v

# Apply new migrations for schema changes
docker compose exec core-api npx prisma migrate dev --schema apps/core-api/prisma/schema.prisma --name your_migration_name
```
```bash
# printing all contents of a table in database
docker compose exec database psql -U postgres -d bazar_db -c "SELECT * FROM core.com_posts;"
```

`backend_node_modules` is shared by `core-api` and `auth-service`. If you add a backend dependency while containers are already running, install it into the shared volume or rebuild:

```bash
docker compose exec core-api npm install <package>
```

A fresh image build with an empty volume installs dependencies from `package.json` automatically.

## Local development without Docker

Start only PostgreSQL with Docker:

```bash
docker compose up database
```

Backend:

```bash
cd backend
npm install
npm run prisma:generate:auth
npm run prisma:generate:core
npm run prisma:migrate:auth
npm run prisma:migrate:core
npm run seed
npm run start:auth    # terminal 1, port 3001
npm run start:core    # terminal 2, port 3000
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Vite proxies `/api` to `http://localhost:3000` by default. Override the target with `API_PROXY_TARGET`. If you set `VITE_CORE_API_URL` or `VITE_AUTH_API_URL`, the browser calls those origins directly; core enables credentialed CORS for this.

To let `core-api` serve built pages locally, run `cd frontend && npm run build`. Core reads `frontend/dist` by default and honors `PUBLIC_DIR`.

## Authentication and roles

Roles are stored in `auth.roles` and seeded with JSON permissions:

| Role     | Intended access                                            |
| -------- | ---------------------------------------------------------- |
| `admin`  | Manage users, roles, reports, community content, and shops |
| `seller` | Manage own shop, stock, and prices                         |
| `member` | View shops/prices, create purchases, create reports        |

Registration always assigns `member`. Only active users can log in.

### Auth flow

1. `POST /api/auth/register` creates a pending Auth user, hashes the password with bcrypt, calls Core's internal profile endpoint, activates the user, and creates a session.
2. `POST /api/auth/login` verifies the bcrypt password and creates a refresh-token family.
3. Auth sets the access and refresh cookies. The access JWT contains `sub`, `email`, `role`, `status`, and `type: "access"`.
4. Core's `JwtAuthGuard` accepts either `Authorization: Bearer <token>` or the `bazar_access_token` cookie and verifies the HS256 signature, issuer `auth-service`, token type, and expiry.
5. `POST /api/auth/refresh` rotates the refresh token. Reusing an old token revokes the entire family.
6. `POST /api/auth/logout` revokes the family and clears both cookies.

On the frontend, `useSession()` calls `/api/profiles/me`. The Axios client retries a 401 once through `/api/auth/refresh`; if refresh fails, it redirects to `/login/`. `useRequireAuth()` provides a page-level client check, while the Core middleware remains the authoritative page guard.

### Page redirects and guards

`backend/apps/core-api/src/main.js` protects all non-API page requests:

| Request state                             | Result                                        |
| ----------------------------------------- | --------------------------------------------- |
| No valid access token on a protected page | Attempt refresh; otherwise redirect `/login/` |
| Valid token, role `seller`                | `/seller/`                                    |
| Valid token, role `member`                | `/community/`                                 |
| Valid token, role `admin`                 | `/home/`                                      |
| Valid token, page outside the role home   | Redirect to the user's role home              |
| `/login` or `/register`                   | Public                                        |

A member or admin requesting `/seller` (or any other page outside their role home) is redirected to their own home; anonymous users go to `/login/`. This is implemented in the Core page middleware, so it applies when pages are served from port 3000. The seller page itself is currently a UI shell; there is no separate client-side role hook.

The current guard protects **pages**. Future seller-only APIs must enforce the `seller` role server-side; a client-side guard is not authorization.

## API overview

### Auth service

Through Core: `/api/auth/*`. Direct to Auth: `/auth/*` on port 3001.

| Method | Path                 | Auth                   | Description                              |
| ------ | -------------------- | ---------------------- | ---------------------------------------- |
| POST   | `/api/auth/register` | Public                 | Body: `name`, `email`, `password`        |
| POST   | `/api/auth/login`    | Public                 | Body: `email`, `password`                |
| POST   | `/api/auth/refresh`  | Refresh cookie or body | Rotates the refresh token                |
| POST   | `/api/auth/logout`   | Refresh cookie or body | Revokes the token family, clears cookies |

Google OAuth is represented in the schema (`oauth_accounts`) and the UI has a Google button, but OAuth endpoints are not implemented yet.

### Core API

| Method | Path                      | Auth                | Description                                  |
| ------ | ------------------------- | ------------------- | -------------------------------------------- |
| GET    | `/api`                    | Public              | Service hello                                |
| POST   | `/api/profiles`           | JWT                 | Upsert the current user's profile            |
| GET    | `/api/profiles/me`        | JWT                 | Current profile plus JWT `role`              |
| POST   | `/api/internal/profiles`  | `x-internal-secret` | Create a profile for a new Auth user         |
| POST   | `/api/posts/scan-receipt` | JWT                 | Multipart field `receipt`; Gemini extraction |
| GET    | `/api/posts`              | Public              | List posts                                   |
| GET    | `/api/posts/:id`          | Public              | Get one post                                 |
| POST   | `/api/posts`              | JWT                 | Create a purchase post                       |
| PATCH  | `/api/posts/:id`          | JWT                 | Update a purchase post                       |
| DELETE | `/api/posts/:id`          | JWT                 | Delete a purchase post                       |

Posts currently use an **in-memory store** in `PostService`; they are lost when `core-api` restarts. The full Prisma-backed purchase, community, shop, and price models are specified in [AGENTS.md](./AGENTS.md) but are not migrated yet.

Example login and profile request:

```bash
curl -i -c cookies.txt \
  -X POST http://localhost:3000/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"community@gmail.com","password":"Password123!"}'

curl -b cookies.txt http://localhost:3000/api/profiles/me
```

Example receipt scan:

```bash
curl -b cookies.txt \
  -F 'receipt=@receipt.jpg' \
  http://localhost:3000/api/posts/scan-receipt
```

Accepted receipt types: JPEG, PNG, WEBP, and PDF, up to 10 MB.

## Database and Prisma

- **Auth schema:** `users`, `roles`, `password_credentials`, `oauth_accounts`, `refresh_tokens`.
- **Core schema:** currently only `profiles`.
- Each service has its own `schema.prisma`, migrations, and generated client under `apps/*/generated/client`.
- The `auth-service` container runs `prisma migrate deploy` for **both** schemas on startup, then runs the seed.
- The seed creates the `admin`, `seller`, and `member` roles plus the three test users and their matching Core profiles.

Useful backend scripts (run from `backend/`):

```bash
npm run prisma:generate:auth
npm run prisma:generate:core
npm run prisma:migrate:auth
npm run prisma:migrate:core
npm run prisma:studio:auth
npm run prisma:studio:core
npm run seed
```

After changing a Prisma schema, create a migration with the Prisma CLI and commit the migration folder. Regenerate the client after schema changes.

## Current feature status

| Area                                                    | Status                                                         |
| ------------------------------------------------------- | -------------------------------------------------------------- |
| Docker environment                                      | Working                                                        |
| Register/login/refresh/logout                           | Working                                                        |
| Roles and permissions seed                              | Working                                                        |
| Profiles and `/profiles/me`                             | Working                                                        |
| Role-based page redirects                               | Working when pages are served by Core                          |
| Seller route access                                     | Working via the server-side page guard; seller page is a shell |
| Gemini receipt scanning                                 | Working when `GEMINI_API_KEY` is set                           |
| Purchase-post form                                      | UI with local mock submit; separate in-memory CRUD API         |
| Community/seller pages                                  | Navigation and route shells; feed/products placeholders        |
| Google OAuth                                            | UI/schema only; backend flow missing                           |
| Shops, bazaars, scraping, alerts, trends, plans, routes | Planned; see `AGENTS.md`                                       |

## Tests and checks

```bash
# Frontend
cd frontend
npm run lint
npm run build

# Backend formatting
cd backend
npm run format
```

The existing Jest setup is boilerplate and is currently not runnable: `jest.config.js` points `rootDir` at a non-existent `src` directory and the ESM decorator setup needs work. Treat backend tests as a known gap.

## Troubleshooting

- **Services cannot connect to the database:** make sure `.env` exists at the repository root and `POSTGRES_PASSWORD` is set. Run `docker compose config` to verify interpolation.
- **Registration fails with a profile error:** check `INTERNAL_SERVICE_SECRET` matches in `core-api` and `auth-service`, and that `CORE_SERVICE_URL` points to `http://core-api:3000` inside Compose.
- **Login works but pages keep redirecting to `/login/`:** use the same host for the frontend and API (`localhost`, not a mix of `localhost` and `127.0.0.1`), clear old cookies, and verify `JWT_ACCESS_SECRET` did not change.
- **Member is redirected away from `/seller/`:** expected; members land on `/community/`.
- **Receipt scanning fails:** set `GEMINI_API_KEY` and a valid `GEMINI_MODEL`. Missing or invalid keys return a bad-gateway error.
- **Backend dependency is missing in Docker:** the shared `backend_node_modules` volume is stale. Run `docker compose exec core-api npm install <package>` or rebuild with an empty volume.
- **Core shows 404 for built pages:** build the frontend (`cd frontend && npm run build`) or let the frontend container build it. Core serves from `frontend/dist` or `PUBLIC_DIR`.
- **Need a clean database:** `docker compose down -v` deletes PostgreSQL data and node_modules volumes, then `docker compose up --build` recreates and reseeds everything.
- **Port already in use:** stop the conflicting local process or change the host port mapping in `docker-compose.yml`.

## Known limitations

- Purchase posts are not persisted to PostgreSQL yet, and the form's submit action is a local mock rather than a call to `POST /api/posts`.
- The Core Prisma schema contains only `profiles`; the full platform schema in `AGENTS.md` is not implemented.
- Seller-only API authorization is not implemented; only page access is guarded.
- Page guards run only in Core on port 3000. The Vite dev server on port 5173 serves the same pages directly, so use port 3000 when testing redirects and role access.
- Registration redirects to `/home/`, and `useRedirectIfAuthenticated` also hardcodes `/home/`, bypassing the role dispatcher. Login redirects to `/`, which routes by role.
- Google OAuth is not wired end to end.
- No email verification, password reset, rate limiting, or production email delivery yet.
- The Vite build emits `frontend/dist/Seller/index.html` with a capital `S`, while URLs use `/seller/`. This works on case-insensitive macOS but may need a casing fix on case-sensitive Linux deployments.
- The Gemini API key was exposed during earlier development output; rotate it before using a real key.
- Seeded test accounts and `SEED_TEST_PASSWORD` are for development only. Do not run the seed in production.
