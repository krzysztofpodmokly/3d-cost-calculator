// The Component Specs of every category: what the form asks for, what the
// server accepts, and how each value is named for display.

import type { ComponentCategory } from "@/db/schema";

export type ComponentSpecName =
  // LED strip
  | "voltage"
  | "kind"
  | "ledsPerMeter"
  | "lightColor"
  | "powerPerMeter"
  | "width"
  // Power supply
  | "outputVoltage"
  | "power"
  | "protectionRating"
  // Controller
  | "controlMethod"
  | "supplyVoltage"
  | "maxCurrent";

/** The stored values; those left blank are missing. */
export type ComponentSpecs = Partial<
  Record<ComponentSpecName, string | number>
>;

export type ComponentSpecField = {
  /** Unique across categories, so an error never shows up at another field. */
  name: ComponentSpecName;
  label: string;
  /** Unit of the value, when it has one. */
  unit?: string;
  required?: boolean;
} & (
  | {
      type: "choice";
      /** Display names by value. */
      options: Record<string, string>;
      /** The values are numbers, and are stored as such. */
      numeric?: boolean;
      /** Shown when nothing valid is chosen. */
      message: string;
    }
  | { type: "number" }
  | { type: "text"; placeholder?: string }
);

/** The fields of each category, in display order; empty when it has none. */
export const componentSpecFields: Record<
  ComponentCategory,
  readonly ComponentSpecField[]
> = {
  led_strip: [
    {
      name: "voltage",
      label: "Napięcie",
      type: "choice",
      numeric: true,
      options: { "5": "5 V", "12": "12 V", "24": "24 V" },
      message: "Wybierz napięcie.",
      required: true,
    },
    {
      name: "kind",
      label: "Rodzaj",
      type: "choice",
      options: {
        cob: "COB",
        smd: "SMD",
        neon_flex: "Neon flex",
        other: "Inny",
      },
      message: "Wybierz rodzaj taśmy.",
      required: true,
    },
    { name: "ledsPerMeter", label: "LED-y na metr", type: "number" },
    {
      name: "lightColor",
      label: "Barwa",
      type: "choice",
      options: {
        warm: "Ciepła",
        neutral: "Neutralna",
        cold: "Zimna",
        rgb: "RGB",
        rgbw: "RGBW",
        single: "Jednokolorowa",
      },
      message: "Wybierz barwę z listy.",
    },
    {
      name: "powerPerMeter",
      label: "Moc na metr",
      unit: "W/m",
      type: "number",
    },
    { name: "width", label: "Szerokość", unit: "mm", type: "number" },
  ],
  power_supply: [
    {
      name: "outputVoltage",
      label: "Napięcie wyjściowe",
      unit: "V",
      type: "number",
      required: true,
    },
    { name: "power", label: "Moc", unit: "W", type: "number", required: true },
    {
      name: "protectionRating",
      label: "Stopień ochrony",
      type: "text",
      placeholder: "np. IP67",
    },
  ],
  controller: [
    {
      name: "controlMethod",
      label: "Sterowanie",
      type: "choice",
      options: {
        wifi: "Wi-Fi",
        zigbee: "Zigbee",
        bluetooth: "Bluetooth",
        remote: "Pilot",
        wired: "Przewodowe",
        other: "Inne",
      },
      message: "Wybierz sterowanie.",
      required: true,
    },
    {
      name: "supplyVoltage",
      label: "Napięcie zasilania",
      type: "text",
      placeholder: "np. 5–24 V",
    },
    { name: "maxCurrent", label: "Maksymalny prąd", unit: "A", type: "number" },
  ],
  cable: [],
  connector: [],
  mounting: [],
  other: [],
};
