# TasKlean

Frontend for [TasKlean](https://github.com/TasKlean) - a group task tracker. Create a group, invite
members, add and edit tasks, assign them, and keep track of who actually did what.
_Clean tasks, clear minds._

[![CI](https://github.com/TasKlean/tasklean-fe/actions/workflows/ci-staging.yml/badge.svg)](https://github.com/TasKlean/tasklean-fe/actions/workflows/ci-staging.yml)
[![Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=TasKlean_tasklean-fe&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=TasKlean_tasklean-fe)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=TasKlean_tasklean-fe&metric=coverage)](https://sonarcloud.io/summary/new_code?id=TasKlean_tasklean-fe)
[![Maintainability](https://sonarcloud.io/api/project_badges/measure?project=TasKlean_tasklean-fe&metric=sqale_rating)](https://sonarcloud.io/summary/new_code?id=TasKlean_tasklean-fe)
[![Reliability](https://sonarcloud.io/api/project_badges/measure?project=TasKlean_tasklean-fe&metric=reliability_rating)](https://sonarcloud.io/summary/new_code?id=TasKlean_tasklean-fe)
[![Security](https://sonarcloud.io/api/project_badges/measure?project=TasKlean_tasklean-fe&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=TasKlean_tasklean-fe)

The Spring Boot API lives in [tasklean-be](https://github.com/TasKlean/tasklean-be).

## Requirements

- **Node 26** (`.nvmrc`, `engines.node`). npm comes from Node's bundled copy.
- **The API running somewhere**, local or staging. Nothing in the browser calls it directly.

Port in use is `3000`, which is the origin the backend's dev CORS allows.

## Running it locally

```bash
npm ci
cp .env.example .env.local   # fill in the four values below
npm run dev                  # http://localhost:3000
```

```properties
API_BASE_URL=http://localhost:8080
SESSION_SECRET=any-32-plus-character-random-string
BFF_HOP_SECRET=must-match-one-entry-in-the-backend's-BFF_HOP_SECRETS
NEXT_PUBLIC_GOOGLE_CLIENT_ID=the-backend's-GOOGLE_CLIENT_ID
```

All four are required and validated on startup by `config/env`, so a missing one fails. Whitespace-only counts as missing.

For a backend of your own, in `../tasklean-be`:

```bash
docker compose up -d         # Postgres, Mailpit, LocalStack
./mvnw spring-boot:run       # http://localhost:8080, migrated and seeded
```

The seed gives you three users, a couple of groups and some tasks, so there is a board to look at
straight away. Sign in as `bob@example.com` / `DevPass1!`. Verification and password-reset emails
turn up in Mailpit at http://localhost:8025.

Dev issues 1-year access tokens, so nothing expires while you work and the refresh path only fires
if the backend's `JWT_EXPIRATION` is lowered.

## Scripts

| Command                 | What it does                                      |
| ----------------------- | ------------------------------------------------- |
| `npm run dev`           | Dev server on :3000                               |
| `npm run build`         | Production build                                  |
| `npm run start`         | Serve the production build                        |
| `npm run lint`          | ESLint                                            |
| `npm run typecheck`     | `next typegen`, then `tsc --noEmit`               |
| `npm test`              | Vitest, single run                                |
| `npm run test:watch`    | Vitest, watch mode                                |
| `npm run test:coverage` | Vitest with coverage, writes `coverage/lcov.info` |
| `npm run format`        | Prettier, write                                   |
| `npm run format:check`  | Prettier, check only                              |

`typecheck` runs `next typegen` first on purpose: Next generates its route types into `.next/types`,
so a bare `tsc` fails on a clean checkout.

## What's in it

- **Auth**: password sign-in, registration and verification, password reset, Google sign-in with a
  per-attempt nonce, TOTP two-factor with recovery codes, per-device sessions, role based AUTHZ.
- **Groups**: a searchable, filterable list, create and join by code, per-group settings and more.
- **The board**: a page of groups tasks with choosable view, views are filterable and sortable. 
  Create, read or edit task from a sidepanel.
- **Rounds**: complete a task in one press or with minutes, a note and photo proof, skip a round
  nobody did, claim an unheld task, archive, and undo the newest round.
- **Fair share**: who did how much over a window, with places, trends and titles.
- **Labels**: the household's categories and tags, each customizable.
- **Audit trails**: a group's activity and the account's own, filtered by entity,
  person and date range. Access controlled by role.
- **Images**: uploaded straight to a private bucket through a pre-signed URL.
- **Accessibility**: accessability adapted.

Adapted for mobile and desktop.

## Architecture and design choices

**Backend for frontend**. The browser never holds a token and never calls Spring:
the session is an encrypted cookie, every read happens in a Server Component and every write in a
Server Action.

Next.js 16 (App Router, Turbopack), React 19, TypeScript 6 strict, Tailwind 4, Vitest with MSW.
Four libraries beyond the framework: `jose` for the sealed cookie, `lucide-react` for icons,
`uqr` for the two-factor QR code and `zod` for validation. `server-only` is the fifth
dependency and ships nothing: it throws if a module holding a secret is imported into the
browser bundle.

```
src/
├── app/           the route tree: (public), (auth) and (app) groups, plus two Route Handlers
├── proxy.ts       the auth boundary
├── components/    common/ for what more than one screen shares, app/ mirroring the route tree
├── lib/           all non-UI logic, one directory per feature, no index files
└── test/          the MSW server and the password-policy vectors mirrored from the backend
```

A few decisions worth knowing before reading the code:

- **The session is a JWE, not a signed token**, since it carries the refresh token. There is no
  server-side store: the sealed pair lives in the browser.
- **Proxy is default-deny** and the one place a rotated refresh token can be written.
- **One module knows the API envelope.** `lib/api/client` unwraps `{ success, message, code, data }`
  and throws `ApiError`; nothing above it sees those fields.
- **Filters live in the URL and nothing is client sorted/filtered.**
- **Server Components by default.** `'use client'` sits as far down the tree as it can, usually on a
  leaf holding one piece of state.
- **Every colour, radius and font is a token** in `globals.css`, named by role.

[`PROJECT_BIBLE.md`](PROJECT_BIBLE.md) and [`CLAUDE.md`](CLAUDE.md)

## Tests and CI

```bash
npm test
npm run test:coverage
```

Tests sit beside the code they cover. **HTTP is mocked at the network boundary with MSW**. The suite 
runs in a pinned non-UTC timezone, because on a UTC machine a naive `new Date()` on an API timestamp 
is right by accident and the tests that exist to catch it would pass against the bug.

CI runs lint, typecheck, coverage, format and build in one job, then the SonarCloud quality gate,
then a Docker image and a deploy: staging from `main`, production from `production`, which promotes
the staging image by digest rather than rebuilding it. Every action is pinned to a commit SHA and
Dependabot watches both the lockfile and the actions.
