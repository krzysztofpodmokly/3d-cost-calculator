Application for tracking the production costs of custom 3D-printed LED neon signs.
Always follow

- Inspect the repository's existing structure, package manager, scripts, dependencies, and conventions before changing code. Extend the existing setup; do not assume a framework or recreate infrastructure that is already present.
- Keep each task within its requested scope. Future capabilities are design considerations, not permission to implement them.
- Preserve historical cost accuracy: changes to current catalog prices must not silently alter costs already recorded for prints or component usage.
- Keep cost calculations traceable to the records and inputs that produced them.
- Validate data at appropriate boundaries, including on the server for persisted changes.
- Never claim that tests, linting, type checks, or builds passed unless you actually ran them. Report relevant checks and any that could not be run.
- Do not introduce dependencies, external integrations, or website scraping without a clear need and explicit task scope.
- Never commit secrets, credentials, or private API keys to source code.
  Task-specific guidance
  Read the relevant guide before changing that area:
- [Domain model and cost rules](docs/domain-model-and-costs.md)
- [MVP scope and future features](docs/mvp-and-future-scope.md)
- [Database, validation, and uploads](docs/data-and-integrations.md)
- [UI and frontend conventions](docs/frontend.md)
- [Testing and completion workflow](docs/testing-and-completion.md)
  Repository-specific commands
  Use commands defined by the repository's package manager and scripts. Do not assume command names or add a separate toolchain. If the project establishes non-standard build, type-check, lint, or test commands, document them here once verified.

  Verified commands (pnpm): `pnpm typecheck` (`next typegen && tsc --noEmit`), `pnpm lint`, `pnpm test` (Vitest), `pnpm format:check`, `pnpm build`. Database: change `db/schema.ts`, then `pnpm db:generate` and `pnpm db:migrate`; `pnpm db:seed` fills an empty local database only. Price arithmetic lives only in `lib/pricing.ts`.
