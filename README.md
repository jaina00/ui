# Landlord Portfolio UI

React and Next.js App Router frontend for the property portfolio and tax management application. Rust remains authoritative for authentication, financial rules, and tax calculations.

## Getting started

```bash
cd lp-ui
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3001](http://localhost:3001). The frontend proxies `/api/*` to the Rust service at `http://localhost:3000` by default. Change `BACKEND_API_URL` in `.env.local` if the backend runs elsewhere. Next.js resolves rewrites during startup in development and during `pnpm build` in production, so set the variable before building. It is server-side only; never put credentials or secrets in `NEXT_PUBLIC_*` variables.

## Useful commands

```bash
pnpm dev          # Development server
pnpm dev:debug    # Development server with Node inspector on port 9229
pnpm build        # Production build
pnpm start        # Serve the production build
pnpm lint         # ESLint
pnpm typecheck    # TypeScript
pnpm format       # Format source files
pnpm format:check # Check formatting
pnpm test         # Vitest unit tests
pnpm test:watch   # Vitest watch mode
pnpm test:e2e     # Playwright browser tests
```

Run `pnpm exec playwright install chromium` once before the first browser test.

## Structure

- `src/app`: App Router pages, layouts, and providers.
- `src/features`: feature-specific UI and client-side integration, grouped by domain.
- `src/components/ui`: reusable shadcn/ui components.
- `src/lib/api`: same-origin API client for the Rust service.
- `src/test`: shared test setup.
- `tests/e2e`: Playwright end-to-end tests.

## Debugging

Use `pnpm dev` with browser developer tools for client-side debugging. For server-side Next.js breakpoints, run `pnpm dev:debug` and attach a Node.js debugger to port `9229`. The App Router renders pages and layouts on the server by default; add a `"use client"` boundary only where browser interaction or client-only hooks are needed.

## Authentication

Authentication is managed by the Rust API. Registration, login, logout, and `GET /api/auth/me` use its PostgreSQL-backed application sessions; the session identifier is only held in a `Secure` (outside development/test), `HttpOnly`, `SameSite=Lax` cookie. Sessions expire after 12 hours and are checked against PostgreSQL on each protected request. The browser does not store authentication tokens. Authenticated pages check `/api/auth/me` before rendering and return to the originally requested internal route after login; an ordinary sign-in opens `/home`. The existing `/dashboard` route remains the MTD for Income Tax journey and OAuth return path. Local MTD dashboard preview can bypass authentication only in development. Unsafe API requests must have an `Origin` matching `APP_ORIGIN`; the backend tracks failed login counts and temporary lockout state per normalized email in `failed_login_attempts`.

Apply the migrations in `lp/migrations` in order using the backend migration runner. Set `APP_ORIGIN` to the exact public UI origin (for example `https://portfolio.example.com`) so unsafe requests are protected by Origin validation. For local HTTP development, set `APP_ENV=DEV` and use `APP_ORIGIN=http://localhost:3001`; the local development fallback is also `http://localhost:3001`.

HMRC tokens and the National Insurance number remain backend-only and are fetched using the authenticated user's stored connection. MTD Income Tax enrolments require a NINO; the backend retains a separate Corporation Tax UTR field for future Corporation Tax support. Configure `HMRC_REDIRECT_URI` to the same public UI origin under `/api/hmrc/oauth/callback`, so the session cookie is present when HMRC redirects back. HMRC reauthorisation failures do not invalidate the application session.

The UI reads saved tax businesses from `GET /api/hmrc/enrolments/{enrolment_id}/businesses` and saved Income Tax obligations for the Returns view from `GET /api/hmrc/enrolments/{enrolment_id}/obligations`. The obligations request accepts `fromDate`, `toDate`, and `typeOfBusiness` query filters. `POST /api/hmrc/enrolments/{enrolment_id}/refresh` synchronises both businesses and obligations from HMRC.

Tax business responses include HMRC `businessId` and `tradingName`. Self-employment businesses use the trading name for display, falling back to “Self-employment”; UK property businesses display “UK Property”. Business and obligation matching continues to use the HMRC business ID.

`POST /api/enrolments/mtd-income-tax/connect` accepts a NINO, creates or reuses one MTD Income Tax enrolment, and returns its ID with `authorization_required` (including the HMRC URL), or `connected`. An existing valid connection is reused. The generic OAuth callback saves the HMRC connection and redirects to a validated internal return path; it does not discover businesses or retrieve obligations. The frontend then calls the existing enrolment refresh endpoint to discover businesses and verify access to the NINO. Discovery failures are shown with a retry action, and an empty successful response has its own empty state. `POST /api/hmrc/oauth/start` remains available for reauthorisation and can resume the dashboard sync or Returns view.

`GET /api/hmrc/enrolments` includes persisted management, connection and obligation synchronisation status so onboarding can resume after a page reload or login. `GET /api/hmrc/enrolments/{id}/businesses` includes every discovered business and its `managed` flag. `PUT /api/hmrc/enrolments/{id}/managed-businesses` accepts the complete selection of RealBalance business UUIDs, saves it transactionally, and synchronises obligations for managed businesses. A synchronisation failure keeps the selection and can be retried with the manual refresh endpoint. The dashboard separates managed businesses from other HMRC businesses and excludes unmanaged obligations from its counts. Its three-dot menu contains Sync with HMRC and Manage businesses; ordinary dashboard visits read saved data without calling HMRC.

For backend sandbox testing, export `APP_ENV=DEV` (or `UAT`) and set `HMRC_API_BASE_URL=https://test-api.service.hmrc.gov.uk` in the Rust service environment. See `lp/.env.example` for the values; the Rust service does not load `.env` files automatically. In DEV and UAT, the backend sends `Gov-Test-Scenario: BUSINESS_AND_PROPERTY` when listing tax businesses and `Gov-Test-Scenario: DYNAMIC` when retrieving obligations, only to that exact HTTPS sandbox host. PROD and other HMRC hosts receive neither scenario header. No scenario setting is sent by the frontend.
