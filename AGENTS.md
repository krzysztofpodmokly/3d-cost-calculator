# 3D neon cost calculator

Single-user tool for tracking the production costs of custom 3D-printed LED neon signs. Next.js App Router, SQLite via Drizzle ORM, pnpm.

## Invariants

- **Historical costs are snapshots.** A saved Print keeps the price inputs and cost it was saved with; catalog price changes never alter it.
- **Price arithmetic lives only in `lib/pricing.ts`.** Money is an integer amount in grosze; convert, round, and format through that module.
- **Costs stay traceable** to the records and inputs that produced them; Product totals are derived, never stored.
- **Validate on the server** before persisting; client-side validation is a convenience only.
- **Scope**: build what the task asks. Future features in the docs are design context.
- **English** for code and database identifiers; Polish only in UI text.
- **New dependencies, integrations, or scraping** need explicit task scope. Libraries the docs name as planned are pre-approved: add each with the first task that needs it.
- **Secrets** stay out of source control.
- **Report checks honestly**: list the commands you ran with their results, and the ones you could not run.

## Read before changing

- **Naming domain concepts** (in code, UI, or docs): [GLOSSARY.md](GLOSSARY.md)
- **Domain or cost logic** (products, prints, filaments, components, snapshots, rounding): [docs/domain-model-and-costs.md](docs/domain-model-and-costs.md)
- **Making any database change** (schema, migrations, seed data): follow the steps in [docs/database-migrations.md](docs/database-migrations.md)
- **Database access, validation, or uploads**: [docs/data-and-integrations.md](docs/data-and-integrations.md)
- **UI** (pages, forms, components, styling): [docs/frontend.md](docs/frontend.md)
- **Choosing what to build** or judging scope: [docs/mvp-and-future-scope.md](docs/mvp-and-future-scope.md)
- **Finishing any task** (tests, checks, report): [docs/testing-and-completion.md](docs/testing-and-completion.md)

## Navigation

- `db/schema.ts`: source of truth for the database; the files in `drizzle/` are generated from it, never hand-edited.
- `scripts/seed.ts`: sample data, inserted by `pnpm db:seed` into an empty database only. Update it when a schema change affects the sample rows.
- `lib/storage.ts`: the only access to stored files (images, Project Files).
- `test/setup.ts`: `createTestDb()` builds the in-memory test database from the committed migrations.

## Commands

`package.json` scripts are the source of truth; use pnpm only. Before reporting done, run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm format:check`; add `pnpm build` for routing, config, or server/client boundary changes.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues. Before creating, reading, or updating one, read [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md).

### Domain docs

Single-context: root `GLOSSARY.md` and `docs/adr/`. Before exploring the codebase for a skill, or when a decision may conflict with an ADR, read [docs/agents/domain.md](docs/agents/domain.md).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
