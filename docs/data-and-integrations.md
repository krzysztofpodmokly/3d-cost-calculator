# Database, validation, and uploads

## Database and ORM

The intended stack includes SQL and Drizzle ORM. Before making changes, inspect the actual repository configuration and follow its existing database, schema, and migration conventions.

Keep these concepts distinct:

- Products
- 3D Models
- Prints
- Filaments
- Components
- Product-to-Print relationships
- Product-to-component-usage relationships
- historical cost snapshots
- image metadata/references

Model relationships explicitly rather than storing Product contents as an unstructured blob. Use foreign keys, constraints, and indexes where appropriate for actual access patterns. Use transactions when a multi-step operation must remain consistent.

Do not add speculative tables, services, or abstractions for future features unless they are needed for the requested change.

## Validation and data integrity

Use Zod where it fits the established project patterns. Validate relevant data at the boundary and on the server before persistence; client-side validation alone is insufficient.

Depending on the operation, validate:

- monetary values and unit prices
- quantities and compatible units
- filament usage and spool weights
- print durations
- power consumption and electricity price
- required names and identifiers
- image metadata and upload constraints

Reject negative prices, weights, durations, power values, and quantities unless a documented domain rule explicitly permits them. Optional energy information must not cause validation failures when absent.

Handle missing or deleted related records deliberately. Historical cost data should not silently disappear or be recalculated because a catalog record changed.

## Images and Uploadthing

Images are supported for Products, Prints, and Components. Use Uploadthing when it is configured in the repository and appropriate for the task. Follow existing upload and storage conventions.

Validate file types and sizes at the appropriate boundary, handle upload errors, and display useful thumbnails. Never expose private upload credentials or server secrets to the client.
