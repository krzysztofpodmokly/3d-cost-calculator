# Database, validation, and uploads

## Database

SQLite through `better-sqlite3` and Drizzle ORM.

- **Schema**: `db/schema.ts` is the single source of truth. Implemented tables: `filaments`, `products`, `prints`.
- **Migrations**: change the schema, then `pnpm db:generate` and `pnpm db:migrate`. Migrations in `drizzle/` are generated and committed; `drizzle/meta/_journal.json` must stay in the repo, because the migrator and test database need it.
- **Connection**: `getDb()` from `db/index.ts`. The module imports `server-only`, so call it from Server Components, Server Actions, and route handlers. Standalone Node scripts open their own connection, as `scripts/seed.ts` does.
- **Database file**: `DATABASE_URL`, defaulting to `data.db` (git-ignored).
- **Seed**: `pnpm db:seed` applies migrations and inserts sample data into an empty database only; it skips when any data exists.

### Schema conventions

- Columns are `snake_case` in SQL and `camelCase` in TypeScript, without unit suffixes. Each column's unit is documented in a comment in `db/schema.ts`:
  - money: integer grosze
  - weight: grams (`real`)
  - duration: minutes (integer)
  - timestamps: `integer` with `mode: "timestamp_ms"`
- Integer autoincrement primary keys. Products also carry a unique `slug` for URLs.
- Back domain rules with constraints: `CHECK` for value ranges, foreign keys with a deliberate `onDelete`, indexes on foreign keys.
- Use a transaction when a multi-step write must stay consistent.
- Add tables when a task needs them. 3D Models, Components, component usage, and image references are planned and not yet in the schema.

## Validation

Validate on the server before every persisted change; database constraints are the last line, not the validator. Zod is the intended validator and is not installed yet; add it with the first form or Server Action that persists data.

Depending on the operation, validate:

- prices, parsed from user input with `parsePrice` from `lib/pricing.ts`
- quantities and compatible units
- filament usage and spool weights
- print durations
- power consumption and electricity price
- required names and identifiers
- image metadata and upload constraints

Reject negative prices, weights, durations, power values, and quantities unless a documented domain rule permits them. Missing optional energy data must pass validation.

Handle missing or deleted related records deliberately. Historical cost data must survive catalog changes and deletions; see the deletion rules in [domain-model-and-costs.md](domain-model-and-costs.md).

## Images and Uploadthing

Images are planned for Products, Prints, and Components through Uploadthing, which is not configured yet. When a task adds uploads:

- validate file types and sizes on the server
- handle upload errors
- show useful thumbnails
- keep upload credentials and server secrets out of client code
