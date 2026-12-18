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
