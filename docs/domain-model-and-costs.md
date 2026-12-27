# Domain model and cost rules

## Core concepts

### Product

One specific neon sign. It aggregates the Prints and non-printed component usage records used to produce it.

- Fields: name, description, timestamps; a representative image is planned.
- URL: `/products/[slug]`. The slug is generated from the name (`lib/slug.ts`) and regenerated when the name changes; old URLs then return 404. Duplicate names get `-2`, `-3`, …
- Counts and total cost are derived from associated records, never stored or entered manually.
- Deleting a Product keeps its Prints and unassigns them (`product_id` set to null).

### 3D Model

The digital design, not a physical print. One model may produce many Prints and be reused across Products. Deferred: no table yet; add it, with a nullable `prints.model_id`, when a task needs it.

### Print

One physical print run, using exactly one Filament.

- Fields: name, optional Product, Filament, filament used (grams), duration (minutes), print date (defaults to today), notes, cost snapshot.
- No quantity: weight and duration describe the whole run, and printing the same 3D Model twice means two Prints.
- A Print may exist without a Product (tests, prototypes).
- Failed prints are ordinary Prints and count toward the Product cost, since the material was really used.

### Filament

A catalog entry for a filament variant: manufacturer, name, material (`PLA`, `PETG`, `ABS`, `ASA`, `TPU`, `Other`), color name, optional color hex, spool weight, spool price, optional URL, last price-update date.

- Price per gram is derived from spool price ÷ spool weight, never stored.
- Archive a Filament (`archived_at`) to hide it from selection while keeping its history. Hard delete is allowed only for a Filament no Print uses; the foreign key enforces this.

### Component and component usage

Planned, not yet in the schema. A Component is a non-printed item: LED strip, cable, power supply, Gledopto controller, ESP32 board, connector, WAGO connector, screw, glue, heat shrink, switch.

- Catalog attributes: name, category, unit, current unit price, supplier, URL, image, notes. Units include `pcs`, `m`, `cm`, `g`, `kg`, `ml`, plus others when needed.
- Keep the reusable catalog entry separate from the usage record assigned to a Product. The usage record has its own quantity and unit-price snapshot.

## Cost calculations

All price arithmetic goes through `lib/pricing.ts`, which is unit-tested and independent of the UI.

### Money and rounding

- Amounts are integer grosze. `parsePrice` converts user input to grosze, `formatPrice` turns grosze into display text (`89,00 zł`).
- A Print's cost is computed exactly and rounded half up to a whole grosz once, when the Print is saved (`calculatePrintCost`).
- A Product total is the sum of the stored, rounded costs (`sumCosts`), so the breakdown always adds up to the displayed total.
- Example: 42.37 g of an 89 zł / 1000 g spool → 42.37 × 8900 / 1000 = 377.093 → `377` grosze (3,77 zł).

### Print price snapshot

Every Print stores the price it was costed with:

| Column            | Meaning                                                    |
| ----------------- | ---------------------------------------------------------- |
| `price`           | grosze paid for `priceBasis` grams                         |
| `priceBasis`      | grams that `price` refers to                               |
| `priceOverridden` | true when the price was entered manually                   |
| `cost`            | grosze, `round_half_up(filamentUsed × price / priceBasis)` |

- From the catalog: `price` = spool price, `priceBasis` = spool weight (e.g. 7900 for 750 g).
- Override: the user enters a price per kg; `priceBasis` = 1000 and `priceOverridden` = true.

Updating a Filament's catalog price never changes a saved Print.

### Editing a saved Print

Editing a Print is an explicit change, so recalculate deliberately and show the new cost before saving:

- Changing the grams recalculates `cost` from the Print's own snapshot, not the current catalog.
- Changing the Filament takes the new Filament's current catalog price, unless the price is overridden.

### Components

Usage cost = `quantity × snapshotted unit price`. Check unit compatibility and validate values. The same snapshot rule applies: catalog price changes never alter recorded usage costs.

### Product total

Sum of Print costs, component usage costs, and any further cost categories implemented within scope. Show the Print and component subtotals, the total, and a drill-down to each contributing record.

### Optional energy estimate

Optional; a Print is always creatable without energy data. Implement only when a task includes it.

- `energy (kWh) = power (W) × duration (h) / 1000`
- `Energy Estimate = energy (kWh) × price per kWh`
- Example: 150 W × 5 h = 0.75 kWh; at 1.20 zł/kWh the estimate is 0.90 zł.

Label estimates clearly as estimates. Device/API measurements are future work.
