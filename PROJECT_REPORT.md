# SubscriptX — Project Report

## What was built

A complete NestJS (TypeScript) backend: auth, users, subscription plans,
subscriptions (subscribe/upgrade/downgrade/cancel with lifecycle tracking),
idempotent usage metering with plan-limit enforcement, invoices with a
simulated payment-provider adapter, BullMQ/Redis background jobs for invoice
generation and renewals, an admin reporting dashboard, Swagger docs, DTO
validation, centralized exception handling, rate limiting, Prisma/MySQL
schema with migrations-ready models, seed data, Docker/Docker Compose, a unit
test suite (30 tests across auth/plans/subscriptions/usage/invoices/billing),
an e2e smoke spec, README and this report.

## Environment constraints (read first)

This conversation's cloud sandbox has **no outbound network access**
(`npm install` fails with `ENOTFOUND registry.npmjs.org`; confirmed by a live
test before starting). No `device_bash` tool was available either, so there
was no shell on your computer to install Node/npm/Docker/MySQL/Redis there.
The entire source tree was therefore **hand-written** rather than scaffolded
with `nest new`/`npm install`, and nothing in this project has been run
against a real Node/npm/Prisma/Jest/Docker toolchain.

## What was actually verified

- **JSON/YAML config validity**: `package.json`, `tsconfig.json`,
  `tsconfig.build.json`, `nest-cli.json`, `.prettierrc`, `test/jest-e2e.json`
  all parse as valid JSON; `docker-compose.yml` parses as valid YAML.
- **TypeScript syntax**: every `.ts` file (62 total — 60 in `src/`, plus
  `prisma/seed.ts` and `test/app.e2e-spec.ts`) was parsed with the real
  TypeScript compiler's parser (`ts.createSourceFile`, TypeScript 6.0.3,
  already installed in this sandbox). **0 syntax errors.** This confirms the
  files are well-formed TypeScript; it does **not** confirm type-correctness
  or that imports resolve, since no `node_modules` exist here.
- **Internal consistency, by inspection**: module imports/exports,
  Prisma model field names used in services, enum value strings matching the
  Prisma schema enums, and DTO shapes were cross-checked by hand while
  writing the code.

## What was NOT verified (and why)

- `npm install` — no network access in this sandbox.
- `tsc` type-checking / `nest build` — needs the real `@nestjs/*`, `@prisma/client`,
  `bullmq`, etc. type definitions from `node_modules`.
- `npx prisma generate` / `prisma migrate dev` — needs `npm install` first and
  a reachable MySQL instance.
- `npm test` (Jest/ts-jest) and `npm run test:e2e` — needs `node_modules`
  (ts-jest, @nestjs/testing, supertest) and, for the e2e spec, a live MySQL +
  Redis.
- `eslint` — same reason.
- `docker compose up` / the Dockerfile build — no Docker daemon reachable
  from this sandbox or the device bridge.

None of these were retried repeatedly or claimed to have passed; they are
listed here as open items for you to run locally.

## Commands to run locally

```bash
cd Backend_Projects/07_SubscriptX_TypeScript_NestJS
cp .env.example .env
npm install
npx prisma generate
docker compose up -d mysql redis     # or point DATABASE_URL/REDIS_HOST at your own
npx prisma migrate dev --name init
npm run prisma:seed
npm run lint
npm test
npm run test:e2e                      # once mysql+redis are up and migrated
npm run build
docker compose up --build             # full stack including the app container
```

## Known gaps / things to double-check once you have a real toolchain

- Package version ranges in `package.json` are recent-as-of-training
  compatible versions for the NestJS 10.x line; `npm install` may pull minor
  bumps — run `npm outdated` after install if you want exact pinning.
- `joi` is listed as a dependency for `src/config/validation.schema.ts`;
  nothing else in the stack list required it, so flagging it explicitly in
  case you'd rather inline simpler validation.
- The simulated payment provider's random failure rate
  (`PAYMENT_PROVIDER_FAILURE_RATE`, default 5%) means invoice status in a
  real run will sometimes land on `FAILED`/`OVERDUE` rather than `PAID` —
  that's intentional (it exercises the retry path), not a bug.
- The unit tests mock `PrismaService` entirely, so they validate business
  logic (idempotency, ownership checks, limit enforcement, state machine
  rules) but not actual SQL/Prisma query correctness — the e2e spec and a
  manual `prisma studio` check cover that once a DB is available.

## Portfolio delivery

- Project folder: `Backend_Projects/07_SubscriptX_TypeScript_NestJS/`
- ZIP backup: `Backend_Projects/07_SubscriptX_TypeScript_NestJS.zip`
  (excludes `node_modules`, `dist`, `coverage`, `.env`, `.git`)
- Tracker: one new row added to `Software_Engineering_Portfolio_Tracker.xlsx`
  (Project ID 63, Category "Backend Development", Category Project No.
  "Backend 06"), status **In Progress** pending real toolchain verification,
  formatted per `TRACKER_FORMATTING_STANDARD.md`.
