# Domain model and cost rules

## Core concepts

### Product

A Product represents one specific neon/project and aggregates the physical items used to produce it. It may contain associated Prints and non-printed component usage records.

Product metadata may include a name, description, representative image, creation/update timestamps, and derived counts and costs. A Product's total cost must be derived from its associated records, not maintained as an unexplained manually entered total.

### 3D Model

A 3D Model is the digital design, not a physical print. One model may result in multiple Prints and may be reused across Products. Keep this concept distinct in the data model even if full model-management functionality is deferred.

### Print

A Print is a physical printing operation. Relevant information includes name, optional image, quantity where applicable, selected filament, filament weight in grams, duration, date, optional energy estimate, and a traceable cost breakdown.

### Filament

A Filament is a catalog entry for a filament type/variant. Relevant attributes include manufacturer, product name, material type, color, spool weight, spool price, price per gram, optional product URL/supplier, and last price-update date.

Filaments are selected from a dropdown when creating a Print. A Print may override the catalog price when necessary.

### Component and component usage

A Component is a non-printed physical item such as an LED strip, cable, power supply, Gledopto controller, ESP32 board, connector, WAGO connector, screw, glue, heat shrink, or switch.

Catalog attributes may include name, category, unit, current unit price, supplier, URL, image, and notes. Units may include `pcs`, `m`, `cm`, `g`, `kg`, and `ml`, plus other units when needed.

Keep the reusable catalog entry distinct from the component usage record assigned to a Product. The usage record needs its own quantity and historical unit-price snapshot.

## Cost calculations

Keep business calculations separate from UI components and make them straightforward to test.

### Filament

- Record filament usage in grams.
- Calculate price per gram from spool price divided by spool weight.
- Calculate material cost as `used weight in grams × price per gram`.
- Example: `42 g × (89 zł / 1000 g) = 3.738 zł`, displayed as `3.74 zł` when rounded to two decimal places.
- A Print-level price override takes precedence over the current catalog price for that Print.
- Use decimal-safe arithmetic appropriate to the database and application stack for persisted monetary values. Avoid unnecessary intermediate rounding and apply a consistent display/persistence policy.

### Historical snapshots

When saving a Print, persist the price inputs and calculated cost required to preserve the financial result at that time. Updating a Filament's catalog price must not change historical Print costs.

Apply the same rule to component usage: changing a catalog price must not silently change previously recorded Product costs. Keep current catalog data separate from historical usage records. If a historical record is explicitly edited, make the effect on its stored costs deliberate and consistent.

### Components

Calculate component usage cost as:

`quantity × snapshotted unit price`

Ensure units are compatible and values are validated.

### Product total

Derive the tracked Product cost from associated Print costs, component usage costs, and any additional cost categories that have explicitly been implemented within scope.

Show Print and component subtotals, the total, and a drill-down to the individual records contributing to each amount.

### Optional energy estimate

Energy estimation is optional and must not prevent a Print from being created when data is unavailable.

When implemented, use:

- average power consumption in watts
- print duration in hours
- electricity price per kWh

Formulas:

`energy (kWh) = power (W) × duration (h) / 1000`

`energy cost = energy (kWh) × price per kWh`

Example: `150 W × 5 h = 0.75 kWh`; at `1.20 zł/kWh`, estimated cost is `0.90 zł`.

Clearly distinguish estimated consumption/cost from measured values. Device/API-based measurements are out of scope unless specifically requested.
