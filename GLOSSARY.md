# 3D Neon Cost Calculator

Tracks what it costs to produce custom 3D-printed LED neon signs, from the material each print consumed to the components built into each sign.

## Products and prints

**Product**:
One specific neon sign, the physical thing being made and costed.
_Avoid_: Neon, project, sign, order

**Print**:
A single run of the printer that consumed one Filament, whether or not it succeeded.
_Avoid_: Part, element, job, print job

**Failed Print**:
A Print whose output was unusable; it remains a Print and its material counts toward the Product Cost.
_Avoid_: Waste, scrap

**Unassigned Print**:
A Print that belongs to no Product, such as a test or calibration run.
_Avoid_: Orphan print

**3D Model**:
The digital design a Print is made from; one 3D Model can yield many Prints across many Products.
_Avoid_: File, STL, design

## Catalog

**Catalog**:
The reusable list of Filaments and Components with their current prices, independent of any Product.
_Avoid_: Inventory, stock

**Filament**:
A Catalog entry for one purchasable filament variant (manufacturer, material, color) sold on a Spool.
_Avoid_: Spool, roll, material

**Spool**:
The unit in which a Filament is bought, defined by its weight and price.
_Avoid_: Roll, reel

**Material**:
The plastic type of a Filament, such as PLA or PETG.
_Avoid_: Filament type

**Archived Filament**:
A Filament no longer offered for new Prints but kept so past Prints still show what they used.
_Avoid_: Deleted filament

**Component**:
A Catalog entry for a non-printed item built into a Product, such as an LED strip, controller, power supply, or connector.
_Avoid_: Part, accessory, hardware

**Component Usage**:
A record of how much of one Component went into one Product, at the price paid then.
_Avoid_: Component assignment, BOM line

## Costs

**Catalog Price**:
The current price of a Filament's Spool or a Component's unit, which may change at any time.
_Avoid_: List price, current cost

**Price Snapshot**:
The price a Print or Component Usage was costed with, frozen when it was recorded so later Catalog Price changes never alter it.
_Avoid_: Historical price, saved price

**Price Override**:
A Price Snapshot entered by hand instead of copied from the Catalog Price, as a price per kilogram.
_Avoid_: Custom price, manual price

**Price per Gram**:
A Filament price divided by the weight it refers to; always derived, never recorded.
_Avoid_: Unit price (for filament)

**Print Cost**:
The material cost of one Print: Filament used times its Price per Gram, rounded to a whole grosz.
_Avoid_: Filament cost, print price

**Product Cost**:
The total tracked production cost of a Product: the sum of its Print Costs and Component Usage costs.
_Avoid_: Price, product price, total price

**Cost Breakdown**:
The itemised view of a Product Cost, down to each Print and Component Usage that contributes to it.
_Avoid_: Cost summary, invoice

**Energy Estimate**:
An optional, approximate electricity cost of a Print from average power, duration, and price per kWh; always labelled as an estimate.
_Avoid_: Energy cost, power usage (when measured values are meant)
