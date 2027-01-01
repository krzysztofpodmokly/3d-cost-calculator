# Domain model and cost rules

## Core concepts

### Product

One specific neon sign. It aggregates the Prints and Component Usages that went into it.

- Fields: name, description, required image, optional Project File, timestamps.
- URL: `/products/[slug]`. The slug is generated from the name (`lib/slug.ts`) and regenerated when the name changes; old URLs then return 404. Duplicate names get `-2`, `-3`, …
- Counts, total cost, filament, and duration are derived from associated records, never stored or entered manually.
- Deleting a Product deletes its Prints and Component Usages (`on delete cascade`). Delete its stored images and Project File too, after the database delete succeeds. The Components and their images stay.

### Project File

One optional 3D file with the whole Product, prepared by the user in Bambu Studio, for preview and download. It has no effect on costs.

- The app never inspects it against the Prints and never warns about a mismatch; its content is the user's responsibility.
- Replacing it keeps no history.
- Supported formats: see [Project File formats](data-and-integrations.md#project-file-formats).

### Print

A printed element of a Product, using exactly one Filament.

- Fields: name, Product, Filament, required image, quantity (defaults to 1), filament used (grams), duration (minutes), print date (defaults to today), notes, cost snapshot.
- Filament used and duration describe **one piece** and are typed in from the slicer. Multiply by quantity for totals; when quantity is above 1, show both values.
- A Print always belongs to a Product. It has no page and no 3D file of its own; it is shown on the Product page.
- Failed, test, and calibration prints are not tracked.

### Filament

A catalog entry for a filament variant: manufacturer, name, material (`PLA`, `PETG`, `ABS`, `ASA`, `TPU`, `Other`), color name, optional color hex, spool weight, spool price, optional URL, last price-update date.

- Price per gram is derived from spool price ÷ spool weight, never stored.
- The price-update date is set when a Filament is added and when its spool price or spool weight changes, and at no other time.
- Archive a Filament (`archived_at`) to hide it from selection while keeping its history. Hard delete is allowed only for a Filament no Print uses; the foreign key enforces this.

### Component

A catalog entry for a non-printed item: LED strip, cable, power supply, Gledopto controller, ESP32 board, connector, WAGO connector, screw, glue, heat shrink, switch.

- Fields: name, category, Component Specs, unit, unit price, last price-update date, optional supplier, URL, image, and notes.
- Categories and units are fixed lists in `db/schema.ts`, backed by constraints. The Catalog lists Components in the order of the categories there, then by name.
- The category decides which Component Specs are recorded. `lib/component-specs.ts` defines them for the form and for validation: LED strips, power supplies, and controllers have some, the other categories none. Saving a changed category discards the specs of the old one.
- Component Specs never affect costs, and changing them does not move the price-update date.
- The unit price is the Catalog Price of one unit in whole grosze; the user converts pack prices.
- The price-update date is set when a Component is added and when its unit price or unit changes, and at no other time.
- Archive a Component (`archived_at`) to hide it from selection while keeping its history. Hard delete is allowed only for a Component no Product uses, archived or not; the foreign key enforces this. Delete its stored image too, after the database delete succeeds.

### Component Usage

The record of a Component used in a Product, kept separate from the reusable catalog entry.

- Fields: Product, Component, quantity, and the snapshotted unit price, unit, and cost.
- The quantity is above 0: a whole number for pieces (`pcs`), at most 2 decimal places for other units.
- One Component may appear in a Product more than once, so purchases at different prices stay separate.
- An Archived Component cannot be added; its existing records can still be edited and deleted.
- The Component's name and image are shown as they are in the Catalog now. Only the price, unit, and cost are frozen.

## Cost calculations

All price arithmetic goes through `lib/pricing.ts`, which is unit-tested and independent of the UI.

### Money and rounding

- Amounts are integer grosze. `parsePrice` converts user input to grosze, `formatPrice` turns grosze into display text (`89,00 zł`).
- A Print's cost covers all its pieces. It is computed exactly and rounded half up to a whole grosz once, when the Print is saved (`calculatePrintCost`).
- A Product total is the sum of the stored, rounded costs (`sumCosts`), so the breakdown always adds up to the displayed total.
- Example: 42.37 g of an 89 zł / 1000 g spool → 42.37 × 8900 / 1000 = 377.093 → `377` grosze (3,77 zł).
- Four such pieces cost 4 × 377.093 = 1508.372 → `1508` grosze, not 4 × 377. The cost of one piece is for display only, computed with a quantity of 1.

### Print price snapshot

Every Print stores the price it was costed with:

| Column            | Meaning                                                               |
| ----------------- | --------------------------------------------------------------------- |
| `price`           | grosze paid for `priceBasis` grams                                    |
| `priceBasis`      | grams that `price` refers to                                          |
| `priceOverridden` | true when the price was entered manually                              |
| `cost`            | grosze, `round_half_up(filamentUsed × quantity × price / priceBasis)` |

- From the catalog: `price` = spool price, `priceBasis` = spool weight (e.g. 7900 for 750 g).
- Override: the user enters a price per kg; `priceBasis` = 1000 and `priceOverridden` = true.

Updating a Filament's catalog price never changes a saved Print.

### Editing a saved Print

Editing a Print is an explicit change, so recalculate deliberately and show the new cost before saving:

- Changing the grams or quantity recalculates `cost` from the Print's own snapshot, not the current catalog.
- Changing the Filament takes the new Filament's current catalog price, unless the price is overridden.
- Removing a saved override takes the Filament's current catalog price, even when the Print's own Filament is archived, because the earlier snapshot was not kept.

### Component Usage cost

- Adding a Component Usage copies the Component's current unit price and unit. No Catalog change ever writes to it.
- When the price or unit in the Catalog differs from what the add form showed, the save is refused and the form shows the new price, so the saved cost is always the one the user saw.
- `cost` = `round_half_up(quantity × unitPrice)`, rounded once when saved (`calculateUsageCost`). A cost too large to store exactly is refused.
- Example: 0.33 m at 24.90 zł/m → 0.33 × 2490 = 821.7 → `822` grosze (8,22 zł).
- Only the quantity can be edited. It is checked against the record's own unit, and the cost is recalculated from its own unit price. To use another Component, delete the record and add a new one.
- There is no Price Override for Component Usages.

### Product total

The sum of the Print subtotal and the Component subtotal, which are sums of the stored Print Costs and Component Usage costs. All three are derived in `lib/products.ts`, never stored. The Product page shows them above a card for each contributing record.

### Optional energy estimate

Optional; a Print is always creatable without energy data. Implement only when a task includes it.

- `energy (kWh) = power (W) × duration (h) / 1000`
- `Energy Estimate = energy (kWh) × price per kWh`
- Example: 150 W × 5 h = 0.75 kWh; at 1.20 zł/kWh the estimate is 0.90 zł.

Label estimates clearly as estimates. Device/API measurements are future work.
