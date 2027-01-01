# Database, validation, and uploads

## Database

SQLite through `better-sqlite3` and Drizzle ORM.

- **Schema**: `db/schema.ts` is the single source of truth. Implemented tables: `filaments`, `components`, `products`, `prints`, `component_usages`.
- **Connection**: `getDb()` from `db/index.ts`. The module imports `server-only`, so call it from Server Components, Server Actions, and route handlers. Standalone Node scripts open their own connection, as `scripts/seed.ts` does.
- **Database file**: `DATABASE_URL`, defaulting to `data.db` (git-ignored).
- **Migrations and seed data**: follow [database-migrations.md](database-migrations.md).

### Schema conventions

- Columns are `snake_case` in SQL and `camelCase` in TypeScript, without unit suffixes. Each column's unit is documented in a comment in `db/schema.ts`:
  - money: integer grosze
  - weight: grams (`real`)
  - duration: minutes (integer)
  - timestamps: `integer` with `mode: "timestamp_ms"`
- `components.specs` is JSON, checked only for being well formed: the fields depend on the category and are validated in the app, so a new one needs no migration. Define fields in `lib/component-specs.ts`.
- Integer autoincrement primary keys. Products also carry a unique `slug` for URLs.
- Back domain rules with constraints: `CHECK` for value ranges, foreign keys with a deliberate `onDelete`, indexes on foreign keys.
- Use a transaction when a multi-step write must stay consistent.
- Add tables when a task needs them.

## Validation

Validate on the server before every persisted change; database constraints are the last line, not the validator. Validate with Zod, as `app/products/actions.ts` does, and return expected failures as Polish field or form errors instead of throwing.

Depending on the operation, validate:

- prices, parsed from user input with `parsePrice` from `lib/pricing.ts`
- quantities and compatible units
- filament usage and spool weights
- print durations
- power consumption and electricity price
- required names and identifiers
- image metadata and upload constraints

Reject negative prices, durations, power values, and quantities unless a documented domain rule permits them. Spool weight, filament used, and price basis must be greater than zero. Missing optional energy data must pass validation.

Handle missing or deleted related records deliberately. Historical cost data must survive catalog changes and deletions; see the deletion rules in [domain-model-and-costs.md](domain-model-and-costs.md).

## Stored files

Images and Project Files live on disk; the database keeps only their storage keys and metadata.

- All access goes through `lib/storage.ts` (`saveFile`, `withStoredFile`, `openFile`, `deleteFile`, `deleteUnusedFiles`, `isStorageKey`), so the backend can change in one place.
- Files go to `STORAGE_DIR`, defaulting to `storage/` (git-ignored). Back it up together with the database.
- Keys are random and independent of the Product slug, which changes with the name.
- Save the file first, then write the row; delete the file when that write fails (`withStoredFile`). When replacing or deleting, change the row first, then delete the old file.
- Server Actions accept 11 MB (`next.config.ts`), enough for one image of up to 10 MB. Project Files (up to 100 MB) go through the Route Handler `/project-files/[productId]`, which streams uploads to disk and serves downloads.
- `lib/image-formats.ts` lists the accepted image formats, detects them from file content, and sets the size limit. `/images/[key]` serves stored images and nothing else.
- `lib/image-upload.ts` validates and stores images in Server Actions; `components/image-field.tsx` is the matching form field. Reuse both for every image. Where the image is optional, use `optionalImageSchema` and the field's `optional` prop.
- Validate file types by content and sizes on the server, handle upload errors, and show useful thumbnails.

### Project File formats

Changing or adding a format must touch one place:

- `lib/project-file-formats.ts` lists the supported formats, 3MF and STL: extension, MIME type, content check, unit, and up axis. The file input, upload, validation, download, and preview read from it.
- Each format names its own preview loader (`importLoader`), imported on demand in the browser, as `lib/load-3mf.ts` and `lib/load-stl.ts` are. Every loader returns the same kind of object, in millimetres (`lib/model-loader.ts`), so the viewer (`lib/model-viewer.ts`) does not know the format.
- `products.project_file_format` has no `CHECK` listing the formats, so a new one needs no migration.
- For glTF, support only the self-contained `.glb`.
- When a file cannot be previewed, show a message and keep the download working.
