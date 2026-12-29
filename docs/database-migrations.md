# Database migrations and seed data

## Before the first real data

Until the user records a real Product, the repository keeps a single initial migration. For a schema change in this phase, replace step 2 below with: delete `drizzle/`, run `pnpm db:generate --name init`, and recreate the local database. Ask the user before deleting `data.db` and `storage/`, and check that they hold only sample data.

Once real data exists, on this machine or a server, delete this section. From then on only add migrations; never change or remove committed ones.

## Changing the database

1. Edit `db/schema.ts`, following the [schema conventions](data-and-integrations.md#schema-conventions).
2. Run `pnpm db:generate` to create the migration in `drizzle/`.
3. Review the generated SQL: constraints, relationships, and that existing rows and historical costs survive. Watch for two traps when it rebuilds a table (`__new_…`):
   - The copy step may select columns the old table does not have. Generate new columns and new constraints as two separate migrations.
   - `PRAGMA foreign_keys=OFF` has no effect inside the migrator's transaction, so dropping `products` would cascade and delete every Print.
4. Run `pnpm db:migrate` to apply it to the local database.
5. Update the database tests and the [seed](#seed-data) wherever the change affects them.
6. Run `pnpm db:generate` again; it must report no remaining changes.
7. Keep the schema, the migration, and `drizzle/meta/` in the same commit. The migrator and test database need `_journal.json`.

For a seed-only or query-only change, do step 5 only.

## Seed data

`pnpm db:seed` runs `scripts/seed.ts`: it applies pending migrations, then inserts sample data into an empty database. When any Filament, Component, Product, Print, or Component Usage exists, it skips the insert, so real records are never overwritten.

### Changing the seed

- Insert everything in the existing transaction.
- Compute costs with `lib/pricing.ts` and slugs with `lib/slug.ts`, so sample rows match what the app would save.
- Save images from `scripts/seed-images/` through `lib/storage.ts`.
- Give each Print a price snapshot copied from its Filament, as `fromCatalog` does, and each Component Usage one copied from its Component, as `usageOf` does.
- When adding a table, seed it and include it in the `hasData` check.

### Verifying the seed

`data.db` may hold real records, so run the seed against a throwaway database and storage directory:

```bash
# Bash
DATABASE_URL=seed-check.db STORAGE_DIR=seed-check-storage pnpm db:seed
```

```powershell
# PowerShell
$env:DATABASE_URL = "seed-check.db"; $env:STORAGE_DIR = "seed-check-storage"; pnpm db:seed; Remove-Item Env:DATABASE_URL, Env:STORAGE_DIR
```

The first run must insert the sample data and a second run must skip it. Then delete `seed-check.db`, any `seed-check.db-*` files, and `seed-check-storage/`.
