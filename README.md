# Business Travel & Expense Management

[![CI](https://github.com/SachaBroglia/business-travel-expenses/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/SachaBroglia/business-travel-expenses/actions/workflows/ci.yml)

A full-stack web application for recording business trips, calculating expense reimbursements, and managing a manager approval workflow. The project originated from a practical business-operations need: reducing manual mileage calculations and standardizing reimbursement requests.

**Status:** portfolio MVP. The original interface is in Italian. The database migration is designed for a new, dedicated Supabase project and contains no real business records.

## Features

- Email/password authentication, registration, logout and password recovery.
- Employee and manager roles.
- Create, view and edit pending trips, including multi-day dates, destination, client/project and notes.
- Mileage calculated from departure and arrival odometer readings; reimbursement rates configurable by a manager.
- Tolls, parking, breakfast/lunch/dinner allowances, accommodation, extra expenses and advances.
- Live reimbursement calculation using a shared TypeScript module; expense lines are rounded to cents before aggregation.
- Manager approval and database-enforced locking of approved trips.
- Row-level authorization: employees access their own trips; managers can review all trips and edit reimbursement settings.

## Technology

| Layer | Technology |
|---|---|
| Frontend and server routes | Next.js App Router, React, TypeScript |
| Styling | CSS and Tailwind CSS |
| Authentication | Supabase Auth, SSR cookie integration |
| Database | PostgreSQL, Supabase Row Level Security, constraints and triggers |
| Verification | ESLint, TypeScript, Node.js test runner, PGlite (isolated PostgreSQL) |

## Architecture

```text
Browser (Italian UI)
  ├─ Next.js pages / Auth callback / Proxy session refresh
  ├─ TypeScript reimbursement and validation modules
  └─ Supabase browser client (public key + user session)
       ├─ Auth
       └─ PostgreSQL
            ├─ user_profiles  → trusted role assignment
            ├─ impostazioni   → current reimbursement policy
            └─ trasferte      → trip, expenses, policy snapshot and status
```

The Proxy handles session refresh and navigation, not data authorization. RLS and PostgreSQL grants enforce access at the database even when requests do not pass through the UI. On insertion, database triggers derive the distance from the odometers and copy the current rate and caps from trusted settings. Existing trips retain their original policy snapshot. Users may not assign their own roles or approve trips; approved trips cannot be edited or deleted via the authenticated application API.

## Getting started

### 1. Requirements

- Node.js 24 LTS and npm
- A **new, dedicated Supabase project** (do not apply the migration to an existing production database)

### 2. Install

```bash
npm ci
```

### 3. Create the schema

Open the SQL Editor in your new Supabase project and execute the single migration:

`supabase/migrations/202612180001_portfolio_schema.sql`

It creates the three application tables, adds initial demonstration rates, configures constraints, indexes, roles and RLS policies, and registers the profile creation and trip protection triggers. It does not import historical trips or user data.

Set the Supabase Auth Site URL to `http://localhost:3000` for local testing, and add these redirect URLs to the allowed list:

- `http://localhost:3000/auth/callback?next=/dashboard`
- `http://localhost:3000/auth/callback?next=/reset-password`

Use an email address you can access to test confirmation and recovery; the PKCE callback requires the initiating browser session. For an actual deployment, configure the corresponding HTTPS URLs and appropriate registration/email settings.

### 4. Environment variables

Copy `.env.example` to `.env.local`.

PowerShell:

```powershell
Copy-Item .env.example .env.local
```

macOS/Linux:

```bash
cp .env.example .env.local
```

Set `NEXT_PUBLIC_SUPABASE_URL` to the new project's URL and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to its publishable key (or legacy anon key). Never supply a service-role or secret key to a browser variable. Do not commit `.env.local`.

### 5. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create test users and confirm their emails if required by the Supabase configuration. New accounts are assigned the `user` role. To test manager features, only a trusted project administrator should promote one designated demo user through the SQL Editor:

```sql
UPDATE public.user_profiles
SET role = 'manager'
WHERE user_id = (
    SELECT id FROM auth.users WHERE email = 'replace-with-demo-manager@example.com'
);
```

Use separate employee and manager accounts to exercise the workflow. Do not share real account credentials or customer information.

## Testing

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit
```

The test suite includes reimbursement and form validation cases and an isolated PostgreSQL/WASM migration test with simulated Supabase roles and `auth.uid()`. It checks cross-user isolation, role escalation prevention, manager-only settings and approval, server-derived mileage, stored policy snapshots, and approved-record locking. These checks do **not** substitute for running an end-to-end authentication and workflow test against a real hosted Supabase project.

### Snapshot verification

The portfolio snapshot was checked locally using Node.js 24: ESLint and TypeScript passed, the test runner reported 31 passing tests, the production build succeeded with placeholder environment values, and the dependency audit reported no known vulnerabilities at the time of the check. HTTP smoke tests confirmed that unauthenticated requests to the protected pages redirect to login. Hosted Supabase authentication and email delivery are not yet verified.

## Repository layout

```text
app/                     Routes, Italian UI, authentication callback
components/              Shared UI
lib/supabase/            Browser and server database clients
lib/trasferte/           Reimbursement and input validation
supabase/migrations/     Reproducible, clean database migration
tests/                   Calculation, validation and database policy tests
proxy.ts                 Server-side session refresh and route redirects
.env.example             Placeholder configuration only
```

## Limitations and future work

- Portfolio MVP, not certified for real payroll, tax or accounting use. Example allowance rates are configurable, not legal reimbursement rates.
- Hosted authentication, email delivery and the full two-account workflow must be tested separately before any deployment.
- No receipt uploads, PDF export, payments, audit trail or mobile-first redesign in this release.
- The archive does not contain real user data, original infrastructure credentials or a production database dump.
- The obsolete parallel `profiles` table from the original prototype was intentionally omitted from the clean migration because the current application uses `user_profiles` exclusively.

The project demonstrates the translation of a practical administrative workflow into a full-stack system, combining business requirements, relational data modeling, functional calculations and access control.
