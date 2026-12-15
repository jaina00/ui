# Income Tax dashboard data

Local development uses the typed mock provider by default. Open `/dashboard` without starting the backend; the development preview bypasses the account check on that route only. Set `INCOME_TAX_DASHBOARD_SOURCE=real` and restart `pnpm dev` to read the backend. Set `INCOME_TAX_DASHBOARD_SCENARIO` to one of the scenarios in `.env.example` to review a fixture. Configuration is read by the dashboard server route; production always selects real data and requires authentication, regardless of these variables. The default mock scenario uses 15 January 2027 as its reference date and disables HMRC operations, business changes and links into real reporting data.

Both providers return the existing `HmrcEnrolment`, `HmrcBusiness` and `BusinessObligations` contracts. The mock fixture supplies HMRC style obligation records; the UI derives overdue, due soon and quarterly progress from those records.

## Backend contract gaps to review later

- The obligations endpoint returns saved records but has no coverage marker for a tax year. A missing quarter must remain unknown; the UI cannot claim that a year is complete or that all historical obligations were returned by HMRC.
- The enrolment response exposes a taxpayer display name. The dashboard currently uses that field as the full name, so the API must continue supplying a suitable taxpayer name.
- `connected` is a Boolean. The UI can prompt reconnection after a structured HMRC operation error, but the list response does not distinguish a revoked authorisation from an enrolment that has never connected.

No backend contract or schema is changed by the mock provider.
