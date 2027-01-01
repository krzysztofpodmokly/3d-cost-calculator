import { describe, expect, it } from "vitest";
import { sortRows } from "./sort";

describe("sortRows", () => {
  it("sorts text in Polish alphabetical order, whatever its case", () => {
    const names = ["Zebra", "Łódź", "lampa", "Mewa", "ćma", "Dom", "Cyrk"];

    expect(sortRows(names, (name) => name, "ascending")).toEqual([
      "Cyrk",
      "ćma",
      "Dom",
      "lampa",
      "Łódź",
      "Mewa",
      "Zebra",
    ]);
  });

  it("sorts numbers inside text by their value", () => {
    const names = ["Neon 10", "Neon 2", "Neon 1"];

    expect(sortRows(names, (name) => name, "ascending")).toEqual([
      "Neon 1",
      "Neon 2",
      "Neon 10",
    ]);
  });

  it("sorts by the first text of a list, then by the next ones", () => {
    const names = [
      ["Devil Design", "PLA"],
      ["Devil", "PLA"],
      ["Devil", "ABS"],
    ];

    expect(sortRows(names, (name) => name, "ascending")).toEqual([
      ["Devil", "ABS"],
      ["Devil", "PLA"],
      ["Devil Design", "PLA"],
    ]);
  });

  it("reverses the order when descending", () => {
    expect(sortRows(["b", "c", "a"], (name) => name, "descending")).toEqual([
      "c",
      "b",
      "a",
    ]);
  });

  it("sorts numbers by value, not by their digits", () => {
    const costs = [10000, 900, 0, 25.5];

    expect(sortRows(costs, (cost) => cost, "ascending")).toEqual([
      0, 25.5, 900, 10000,
    ]);
    expect(sortRows(costs, (cost) => cost, "descending")).toEqual([
      10000, 900, 25.5, 0,
    ]);
  });

  it("sorts dates from the earliest", () => {
    const march = new Date("2026-03-01");
    const december = new Date("2025-12-31");
    const january = new Date("2026-01-15");

    expect(
      sortRows([march, december, january], (date) => date, "ascending")
    ).toEqual([december, january, march]);
  });

  it("puts empty values last in both directions", () => {
    const rows = [
      { id: "null", value: null },
      { id: "small", value: 1 },
      { id: "undefined", value: undefined },
      { id: "large", value: 2 },
      { id: "blank", value: "" },
    ];
    const order = (direction: "ascending" | "descending") =>
      sortRows(rows, ({ value }) => value, direction).map(({ id }) => id);

    expect(order("ascending")).toEqual([
      "small",
      "large",
      "null",
      "undefined",
      "blank",
    ]);
    expect(order("descending")).toEqual([
      "large",
      "small",
      "null",
      "undefined",
      "blank",
    ]);
  });

  it("keeps equal values in their given order in both directions", () => {
    const rows = [
      { id: "first", cost: 5 },
      { id: "cheap", cost: 1 },
      { id: "second", cost: 5 },
      { id: "third", cost: 5 },
    ];
    const order = (direction: "ascending" | "descending") =>
      sortRows(rows, ({ cost }) => cost, direction).map(({ id }) => id);

    expect(order("ascending")).toEqual(["cheap", "first", "second", "third"]);
    expect(order("descending")).toEqual(["first", "second", "third", "cheap"]);
  });

  it("leaves the given rows untouched", () => {
    const rows = [3, 1, 2];

    sortRows(rows, (row) => row, "ascending");

    expect(rows).toEqual([3, 1, 2]);
  });
});
