# UI and frontend conventions

## Technology

The intended technologies are React/Next.js, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion, Nuqs, Drizzle ORM, Zod, and Uploadthing.

Treat this as intended project direction, not proof that any dependency is installed. Inspect the repository's framework version, dependencies, and established patterns before using or adding a technology. Do not introduce a competing solution when the project already has one.

## UI principles

The application should feel like a professional, practical production tool rather than a flashy marketing website.

- Use Product cards with representative images as the primary `/products` view.
- Use thumbnails for Products, Prints, and Components where they help identify physical items.
- Make cost breakdowns easy to scan and trace to individual records.
- Provide appropriate loading, empty, error, and form-validation states.
- Group related form fields and make cost inputs and calculated values understandable.
- Keep important workflows usable on desktop and narrow screens.

## Animation

Use Framer Motion for subtle, purposeful transitions where it improves comprehension, such as dialogs, adding/removing records, expanding details, and updating calculated values. Avoid decorative or excessive animation.

## URL state

Use Nuqs for state that should be shareable or restorable through the URL, where relevant. Examples include search, filters, sorting, selected view, and active tab. Follow existing routing conventions for Product detail pages.
