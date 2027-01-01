# UI and frontend conventions

## Technology

Next.js 16 App Router with TypeScript and Tailwind CSS 4. This Next.js version differs from training data; read the matching guide in `node_modules/next/dist/docs/` before writing routing, data-fetching, or caching code. `next.config.ts` enables `cacheComponents`.

Planned UI libraries, added with the first task that needs each one: Framer Motion, Nuqs, three.js (`three`). `package.json` shows which are installed. Extend an installed solution rather than adding a competing one.

- shadcn/ui is set up (`components.json`, Base UI primitives). Add components with `pnpm dlx shadcn@latest add <name>`; they land in `components/ui/`.
- Imports use the `@/*` alias, which maps to the repository root.

## Language and formatting

- UI text is Polish; code identifiers stay English.
- Display money with `formatPrice` and parse price inputs with `parsePrice`, both from `lib/pricing.ts`.

## UI principles

The application should feel like a professional, practical production tool rather than a flashy marketing website.

- `/products` is a table with one row per Product: thumbnail and name, Product Cost, and number of Print records. The newest come first until the user sorts.
- Build sortable tables from `components/sortable-table.tsx`, as `components/product-table.tsx` does. Each column declares the value to sort by (a number, date, or text, not its formatted form); `lib/sort.ts` orders the rows.
- Keep everything about a Product on `/products/[slug]`: totals, the Project File preview and download, a card per Print with its image and all print parameters, and a card per Component Usage. Neither has a page of its own.
- Use thumbnails for Products, Prints, and Components where they help identify physical items.
- Make cost breakdowns easy to scan and trace to individual records; mark overridden prices visibly.
- Provide loading, empty, error, and form-validation states.
- Build forms in dialogs from `components/form-dialog.tsx`, which handles saving, errors, focus, and closing. Build delete confirmations from `components/delete-dialog.tsx`.
- Group related form fields and make cost inputs and calculated values understandable; show a recalculated cost before saving an edit.
- Keep important workflows usable on desktop and narrow screens.

## Animation

Use Framer Motion for subtle, purposeful transitions where they aid comprehension: dialogs, adding/removing records, expanding details, updating calculated values. Keep animation minimal and functional.

## URL state

Use Nuqs for state that should be shareable or restorable through the URL: search, filters, selected view, active tab. Table sorting is local component state instead: it is not in the URL and resets on reload. Product detail pages live at `/products/[slug]`.
