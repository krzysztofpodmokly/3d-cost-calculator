# Testing and completion workflow

## Before implementation

- Identify the smallest change that satisfies the request.
- If a decision blocks implementation and cannot be resolved from the repository or request, ask a focused question instead of inventing project conventions.

## Tests

Vitest, with test files next to the code they cover (`lib/pricing.test.ts`, `db/schema.test.ts`).

- **Pure logic** (pricing, slugs, calculations): plain unit tests.
- **Database code**: `createTestDb()` from `test/setup.ts` builds a fresh in-memory SQLite database from the committed migrations, so generate migrations before testing schema changes. Code that calls `getDb()` gets the test database via a mock:

  ```ts
  let testDb: TestDb;
  vi.mock("@/db", () => ({ getDb: () => testDb }));
  ```

- `server-only` is stubbed in `vitest.config.mts`, so server modules import cleanly in tests.

## Verification

Before marking a task complete:

1. Confirm the implementation meets the requested scope and preserves relevant domain rules.
2. For cost-related changes, verify calculation inputs, rounding, and historical snapshots.
3. Add or update tests for meaningful business logic and database behavior.
4. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm format:check`; add `pnpm build` for routing, config, or server/client boundary changes.
5. For schema changes, review the generated migration, constraints, and relationship consistency, and confirm `pnpm db:generate` reports no remaining changes.
6. For UI changes, check loading, empty, error, and validation states.
7. Report what changed, important design decisions, checks run with their results, checks that could not run and why, and remaining limitations.
