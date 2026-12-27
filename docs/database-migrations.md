# Database migrations and seed data

## Changing the database

1. Edit `db/schema.ts`, following the [schema conventions](data-and-integrations.md#schema-conventions).
2. Run `pnpm db:generate` to create the migration in `drizzle/`.
3. Review the generated SQL: constraints, relationships, and that existing rows and historical costs survive.
4. Run `pnpm db:migrate` to apply it to the local database.
5. Update the database tests and the [seed](#seed-data) wherever the change affects them.
6. Run `pnpm db:generate` again; it must report no remaining changes.
7. Keep the schema, the migration, and `drizzle/meta/` in the same commit. The migrator and test database need `_journal.json`.

For a seed-only or query-only change, do step 5 only.

## Seed data

`pnpm db:seed` runs `scripts/seed.ts`: it applies pending migrations, then inserts sample data into an empty database. When any Filament, Product, or Print exists, it skips the insert, so real records are never overwritten.

### Changing the seed

- Insert everything in the existing transaction.
- Compute costs with `lib/pricing.ts` and slugs with `lib/slug.ts`, so sample rows match what the app would save.
- Give each Print a price snapshot copied from its Filament, as `fromCatalog` does.
- When adding a table, seed it and include it in the `hasData` check.

### Verifying the seed

`data.db` may hold real records, so run the seed against a throwaway database:

```bash
# Bash
DATABASE_URL=seed-check.db pnpm db:seed
```

```powershell
# PowerShell
$env:DATABASE_URL = "seed-check.db"; pnpm db:seed; Remove-Item Env:DATABASE_URL
```

The first run must insert the sample data and a second run must skip it. Then delete `seed-check.db` and any `seed-check.db-*` files.
