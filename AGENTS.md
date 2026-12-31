<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Frontend project guidance

- Keep feature code under `src/features/<feature>` and reusable UI under `src/components/ui`.
- Keep App Router pages and layouts in `src/app`; prefer Server Components unless interactivity requires a Client Component.
- Call the Rust service through `src/lib/api` and the same-origin `/api` rewrite. Keep backend URLs and credentials out of browser bundles.
- Rust is authoritative for authentication, business rules, and financial/tax calculations; do not reproduce those rules in TypeScript.
- Use strict TypeScript, accessible responsive UI, shared shadcn/ui components, and add Vitest/Playwright coverage for relevant behavior.
- Read and follow `docs/ui-guidelines.md` before implementing or modifying any frontend functionality. Reuse its UI conventions and existing components; update it when introducing a reusable design convention.
- Do not add authentication or dashboard flows until explicitly requested.
- Review relevant workspace and architecture documentation before changes; keep work within the requested scope and follow accepted architectural decisions.
- Do not execute destructive database operations without explicit permission.
- Run relevant checks after implementation: `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` as appropriate. Run `pnpm test:e2e` when browser-level behavior is affected, and report failures or limitations.
- Keep Turbopack as the default bundler. On this Codex execution environment, `pnpm build` may fail while its CSS worker binds a local port (`Operation not permitted`); the same Next.js 16.4.6 Turbopack build has passed locally on the developer's Mac. Report this environment restriction separately from application defects. Do not add Webpack workarounds or change Next.js configuration for it. Use `pnpm dev` for browser-based visual verification.

## Form standards

- Apply these rules to existing and future forms, dialogs, modals, onboarding screens, and editable tables. Verify compliance whenever modifying a form, and add relevant validation tests.
- Use semi-bold (600) field labels and table headings/totals. Mark every required field with a red asterisk immediately after its label, including conditionally required fields. Show `(optional)` in regular, muted text where useful. Indicators must match existing business rules.
- Disable submit until required fields and all applicable validation rules pass, and while submission is in flight. Keep Cancel available unless an in-flight operation requires otherwise. Defensively validate again before calling an API; never submit invalid data.
- Show no errors on initial render. After a field is touched and blurred while invalid, show a concise inline error below it and a subtle red border; clear that error as soon as it becomes valid. Treat whitespace-only required values as empty and preserve entered values after errors. Use `required`/`aria-required`, `aria-invalid`, `aria-describedby`, correct label association, and accessible focus states. Set `noValidate` on forms to avoid native validation popups.
- For composite controls such as category selectors and button groups, show the inline validation message below the control without an error border around the entire group. Preserve the normal styling of its options; do not mark an optional search input as invalid.
- Use shared button components and matching size variants for adjacent actions: identical heights, padding, radius, and vertical alignment. Use indigo primary and neutral outlined secondary actions with consistent disabled styling. Align footer actions right unless the workflow requires another layout.
- Use the shared 40px default size for dropdowns, text inputs, and buttons placed alongside each other. Align their edges and use consistent radius, font size, and internal padding; disabled controls must keep the same dimensions as enabled controls. Check the rendered row rather than adding page-specific height overrides.
- Keep the Mercury/Stripe-inspired design clean and compact: neutral surfaces, subtle borders, clear hierarchy through type and spacing. Border inputs, tables, and functional groups only; avoid unnecessary cards and nested borders. Reuse existing tokens, components, and validation helpers without introducing speculative abstractions.
