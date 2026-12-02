# SubscriptX

Subscription billing and usage management REST API for SaaS businesses, built
with NestJS, Prisma (MySQL) and BullMQ/Redis for background billing jobs.

## Architecture

```
src/
  auth/           registration, login, JWT strategy
  users/          profile read/update, admin user listing
  plans/          subscription plan CRUD (admin) + public catalog
  subscriptions/  subscribe / upgrade / downgrade / cancel, lifecycle
  usage/          idempotent usage-event recording + per-period aggregation
  invoices/       invoice generation + simulated payment provider
  billing/        BullMQ queue + processors (invoice generation, renewals)
  dashboard/      admin reporting (revenue, subscriptions, usage, overdue)
  common/         guards, filters, interceptors, decorators, enums
  prisma/         PrismaService (typed DB client)
  config/         environment configuration + validation
prisma/
  schema.prisma   MySQL schema (User, Plan, Subscription, UsageEvent, Invoice)
  seed.ts         demo admin/customer users, three plans, one subscription
test/
  app.e2e-spec.ts end-to-end smoke test (needs a live DB + Redis)
```

Each feature is a self-contained Nest module (controller + service + DTOs),
with business logic in services and Prisma repositories accessed through a
shared `PrismaService`. Role-based access (`ADMIN` / `CUSTOMER`) is enforced
with a `RolesGuard` + `@Roles()` decorator on top of a JWT `AuthGuard`.

## Key design points

- **Usage idempotency**: `UsageEvent.idempotencyKey` is a unique column. A
  duplicate `POST /usage` call with the same key returns the original event
  instead of double-counting, without needing a separate dedup table.
- **Invoice idempotency**: `Invoice` has a unique constraint on
  `(subscriptionId, periodStart, periodEnd)`, so a retried billing job can
  never create two invoices for the same period.
- **Background billing**: a BullMQ `billing` queue runs two job types —
  `process-renewals` (finds subscriptions whose period has ended, enqueues
  invoice generation, then rolls the subscription to its next period or
  cancels it if `cancelAtPeriodEnd` was set) and `generate-invoice` (creates
  the invoice for the period just billed and attempts payment through the
  payment provider). Both job enqueues use a deterministic `jobId` so BullMQ
  itself also treats a re-enqueue as a no-op.
- **Simulated payment provider**: `PaymentProvider` is an interface injected
  via a `PAYMENT_PROVIDER` token; `SimulatedPaymentProviderService` is the
  only implementation, so no real payment credentials are ever required. Swap
  in a real Stripe/Adyen adapter by providing a different implementation for
  the same token.
- **Rate limiting**: `@nestjs/throttler` is wired globally via `APP_GUARD`.

## Running it

```bash
cp .env.example .env
docker compose up --build
```

This starts MySQL, Redis and the API (the `app` service runs
`prisma migrate deploy` before starting). The API listens on `:3000` with the
prefix `/api/v1`; Swagger docs are at `http://localhost:3000/docs`.

To seed demo data once the containers are up:

```bash
docker compose exec app npx prisma db seed
```

Demo accounts: `admin@subscriptx.dev` / `Admin123!` (ADMIN) and
`customer@subscriptx.dev` / `Customer123!` (CUSTOMER).

### Local development (without Docker for the app)

```bash
npm install
cp .env.example .env     # point DATABASE_URL/REDIS_HOST at your own MySQL/Redis
npx prisma migrate dev
npm run prisma:seed
npm run start:dev
```

### Tests

```bash
npm test          # unit tests (mocked PrismaService, no DB needed)
npm run test:cov  # with coverage
npm run test:e2e  # needs a real MySQL + Redis (see docker-compose.yml)
```

## API overview

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login` |
| Users | `GET /users` (admin), `GET /users/:id`, `PATCH /users/:id` |
| Plans | `GET /plans`, `GET /plans/:id`, `POST /plans` (admin), `PATCH /plans/:id` (admin), `PATCH /plans/:id/deactivate` (admin) |
| Subscriptions | `POST /subscriptions`, `GET /subscriptions/mine`, `GET /subscriptions/:id`, `PATCH /subscriptions/:id/change-plan`, `PATCH /subscriptions/:id/cancel` |
| Usage | `POST /usage`, `GET /usage/subscriptions/:id/summary` |
| Invoices | `GET /invoices/mine`, `GET /invoices/:id`, `POST /invoices/:id/retry-payment` (admin) |
| Dashboard (admin) | `GET /dashboard/revenue`, `/subscriptions`, `/plan-distribution`, `/usage`, `/overdue-invoices` |

Full request/response schemas are in Swagger at `/docs` once the app is
running.

## Known limitations

See `PROJECT_REPORT.md` for exactly what has and has not been executed
against a real toolchain in this environment.
