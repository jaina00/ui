import { describe, expect, it } from "vitest";
import {
  allocationUnits,
  equalShares,
  formatPercentage,
  formatUkDate,
} from "./property-formatting";

describe("property allocation inputs", () => {
  it("splits two, three, and four owners to exactly 100%", () => {
    expect(equalShares(2)).toEqual(["50", "50"]);
    expect(equalShares(3)).toEqual(["33.33", "33.33", "33.34"]);
    expect(equalShares(4)).toEqual(["25", "25", "25", "25"]);
    expect(equalShares(6)).toEqual([
      "16.66",
      "16.66",
      "16.67",
      "16.67",
      "16.67",
      "16.67",
    ]);
    expect(
      equalShares(7).reduce((sum, value) => sum + allocationUnits(value)!, 0),
    ).toBe(1000000);
  });

  it("uses decimal units without floating point totals", () => {
    expect(allocationUnits("33.33")).toBe(333300);
    expect(allocationUnits("33.33333")).toBeNull();
    expect(allocationUnits("-1")).toBeNull();
  });

  it("displays ISO dates and stored decimals clearly", () => {
    expect(formatUkDate("2021-04-21")).toBe("21 April 2021");
    expect(formatPercentage("100.0000")).toBe("100");
    expect(formatPercentage("33.3300")).toBe("33.33");
  });
});
