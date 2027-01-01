"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  components,
  componentUsages,
  products,
  type ComponentUsage,
} from "@/db/schema";
import {
  costTooLargeMessage,
  deleteFailedMessage,
  invalidQuantityMessage,
  parseUsageQuantity,
  priceChangedMessage,
  saveFailedMessage,
  usageNotFoundMessage,
  type ComponentUsageFormState,
} from "@/lib/component-usage-form";
import { calculateUsageCost } from "@/lib/pricing";
import { productNotFoundMessage } from "@/lib/product-form";

const componentRequired = "Wybierz komponent.";
const quantityRequired = "Podaj ilość.";

const editedUsageSchema = z.object({
  // Parsed once the unit is known.
  quantity: z.string(quantityRequired).trim().min(1, quantityRequired),
});

const usageSchema = editedUsageSchema.extend({
  componentId: z
    .string(componentRequired)
    .regex(/^\d+$/, componentRequired)
    .transform(Number),
  // What the form showed, only to compare with the Catalog.
  unit: z.string().nullable(),
  unitPrice: z.string().nullable(),
});

/** A refused save, with what the form shows about it. */
class RefusedError extends Error {
  constructor(
    readonly state: ComponentUsageFormState,
    /** The page shows outdated data, so it needs a refresh. */
    readonly outdated = false
  ) {
    super("The Component Usage was refused");
  }
}

/**
 * Adds a Component to a Product, costed from its current Catalog Price. Refused
 * when the form showed another price or unit, so the saved cost is always the one
 * the user saw. The same Component may be added more than once.
 */
export async function createComponentUsage(
  productId: number,
  formData: FormData
): Promise<ComponentUsageFormState> {
  const parsed = usageSchema.safeParse({
    componentId: formData.get("componentId"),
    quantity: formData.get("quantity"),
    unit: formData.get("unit"),
    unitPrice: formData.get("unitPrice"),
  });
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  return save(() => insertUsage(productId, parsed.data));
}

/**
 * Changes the quantity of a Component Usage. The cost follows its own Price
 * Snapshot, whatever happened to the Component since.
 */
export async function updateComponentUsage(
  id: number,
  formData: FormData
): Promise<ComponentUsageFormState> {
  const parsed = editedUsageSchema.safeParse({
    quantity: formData.get("quantity"),
  });
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  return save(() => updateUsageRow(id, parsed.data.quantity));
}

/**
 * Deletes a Component Usage and leaves its Component as it is. One that is
 * already gone counts as deleted.
 */
export async function deleteComponentUsage(
  id: number
): Promise<{ error?: string }> {
  try {
    getDb().delete(componentUsages).where(eq(componentUsages.id, id)).run();
  } catch (error) {
    console.error("Deleting a Component Usage failed", error);
    return { error: deleteFailedMessage };
  }

  refreshUsages();
  return {};
}

/** Runs a write and turns its failure into errors for the form. */
function save(write: () => void): ComponentUsageFormState {
  try {
    write();
  } catch (error) {
    if (error instanceof RefusedError) {
      if (error.outdated) refreshUsages();
      return error.state;
    }
    console.error("Saving a Component Usage failed", error);
    return { formError: saveFailedMessage };
  }

  refreshUsages();
  return { saved: true };
}

/** Refreshes the pages that show costs or the number of Products per Component. */
function refreshUsages() {
  revalidatePath("/products");
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/components");
}

/** Inserts a Component Usage with its Price Snapshot and cost. */
function insertUsage(
  productId: number,
  { componentId, quantity, unit, unitPrice }: z.infer<typeof usageSchema>
): void {
  getDb().transaction((tx) => {
    const product = tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, productId))
      .get();
    if (!product) throw new RefusedError({ formError: productNotFoundMessage });

    const snapshot = tx
      .select({ unit: components.unit, unitPrice: components.unitPrice })
      .from(components)
      .where(and(eq(components.id, componentId), isNull(components.archivedAt)))
      .get();
    if (!snapshot) {
      throw new RefusedError({
        fieldErrors: {
          componentId: ["Ten komponent nie jest już dostępny. Wybierz inny."],
        },
      });
    }

    if (unit !== snapshot.unit || unitPrice !== String(snapshot.unitPrice)) {
      throw new RefusedError({ formError: priceChangedMessage }, true);
    }

    tx.insert(componentUsages)
      .values({
        productId,
        componentId,
        ...snapshot,
        ...costedQuantity(quantity, snapshot),
      })
      .run();
  });
}

/** Updates the quantity and cost of a Component Usage. */
function updateUsageRow(id: number, quantity: string): void {
  getDb().transaction((tx) => {
    const snapshot = tx
      .select({
        unit: componentUsages.unit,
        unitPrice: componentUsages.unitPrice,
      })
      .from(componentUsages)
      .where(eq(componentUsages.id, id))
      .get();
    if (!snapshot) throw new RefusedError({ formError: usageNotFoundMessage });

    tx.update(componentUsages)
      .set(costedQuantity(quantity, snapshot))
      .where(eq(componentUsages.id, id))
      .run();
  });
}

/** Parses an entered quantity and costs it from the given Price Snapshot. */
function costedQuantity(
  input: string,
  { unit, unitPrice }: Pick<ComponentUsage, "unit" | "unitPrice">
): Pick<ComponentUsage, "quantity" | "cost"> {
  const quantity = parseUsageQuantity(input, unit);
  if (quantity === null) {
    throw new RefusedError({
      fieldErrors: { quantity: [invalidQuantityMessage(unit)] },
    });
  }

  const cost = calculateUsageCost({ quantity, unitPrice });
  if (!Number.isSafeInteger(cost)) {
    throw new RefusedError({ formError: costTooLargeMessage });
  }
  return { quantity, cost };
}
