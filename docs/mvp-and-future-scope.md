# MVP scope and future features

## MVP priorities

Implement in this order unless the user explicitly changes the priorities.

### 1. Products

- `/products` listing, primarily as image cards
- create a Product
- Product detail page at `/products/[slug]`
- name, description, main image, creation/update metadata
- associated Print/component counts and derived total cost

### 2. Prints

Prints need a Filament; until the Filament catalog (3) exists, use the seeded Filaments.

- create a Print and optionally assign it to a Product
- select a Filament
- enter filament weight and print duration
- calculate the Print Cost
- persist historical cost inputs/snapshot
- attach an image
- view Print details/history and cost breakdown

### 3. Filament catalog

- create, edit, and delete filament entries
- manufacturer, name, material, color, spool weight, spool price, and derived price per gram
- archive instead of delete once a Print uses the filament
- dropdown selection in Print forms
- per-Print price override

### 4. Component catalog and Product usage

- create, edit, and delete component entries
- categories, units, and current unit prices
- assign components to Products with quantities
- calculate usage cost using the snapshotted unit price
- optional images and notes

### 5. Product cost summary

- Print subtotal
- component subtotal
- total tracked production cost
- traceable breakdown to individual records

A simple dashboard may summarize Product and Print counts, filament usage, print duration, print cost, component cost, and total tracked production cost. Keep it secondary to core workflows.

The Energy Estimate may be implemented as an optional feature when explicitly included in the task. Actual measurements from a device/API are future work.

## Future features — do not implement unless requested

The data model may leave room for these features, but do not implement them merely because they appear here:

- physical filament spool and remaining-inventory tracking
- automatic filament price updates or price imports from stores such as Szpulomat and Botland
- actual energy measurements from a smart plug/device API
- printer depreciation and maintenance costs
- 3D modeling time and hourly design rates
- manual labor tracking (soldering, assembly, gluing, testing, packaging)
- full production cost beyond currently tracked items
- selling price, margin, profit, customer quotes, invoices, or PDF quotes
- customer management
- inventory management and advanced analytics

Do not scrape websites or rely on their page structure unless a specific task explicitly authorizes it. If price import is requested later, evaluate official APIs or permitted import methods first.
