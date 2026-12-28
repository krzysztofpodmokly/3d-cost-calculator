# MVP scope and future features

## MVP priorities

Implement in this order unless the user explicitly changes the priorities.

### 1. Products

- `/products` listing, primarily as image cards
- create, edit, and delete a Product
- Product detail page at `/products/[slug]`
- name, description, required image, creation/update metadata
- associated Print/component counts and derived total cost

### 2. Prints

Prints need a Filament; until the Filament catalog (4) exists, use the seeded Filaments.

- create, edit, and delete Prints on the Product page
- select a Filament
- enter quantity, and filament weight and print duration per piece
- required image
- calculate the Print Cost and persist its snapshot
- show weight, duration, and cost for one piece and for all pieces
- Product totals: cost, filament, duration

### 3. Project File

- upload, replace, delete, and download one 3MF or STL file per Product
- three.js preview on the Product page: rotate, zoom, dimensions in mm, one neutral color

### 4. Filament catalog

- create, edit, and delete filament entries
- manufacturer, name, material, color, spool weight, spool price, and derived price per gram
- archive instead of delete once a Print uses the filament
- dropdown selection in Print forms
- per-Print price override

### 5. Component catalog and Product usage

- create, edit, and delete component entries
- categories, units, and current unit prices
- assign components to Products with quantities
- calculate usage cost using the snapshotted unit price
- optional images and notes

### 6. Product cost summary

- Print subtotal
- component subtotal
- total tracked production cost
- traceable breakdown to individual records

A simple dashboard may summarize Product and Print counts, filament usage, print duration, print cost, component cost, and total tracked production cost. Keep it secondary to core workflows.

The Energy Estimate may be implemented as an optional feature when explicitly included in the task. Actual measurements from a device/API are future work.

## Future features — do not implement unless requested

The data model may leave room for these features, but do not implement them merely because they appear here:

- print statuses, failed prints, and Prints without a Product
- estimating filament or duration from a 3D file, slicing, or generating 3MF files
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
