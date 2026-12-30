import { describe, expect, it } from "vitest";
import {
  allocationUnits,
  equalShares,
  formatPercentage,
  formatUkDate,
  formatUkTimestamp,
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
    expect(allocationUnits("33.3333")).toBe(333333);
    expect(allocationUnits("33.33333")).toBeNull();
    expect(allocationUnits("-1")).toBeNull();
  });

  it("displays ISO dates and stored decimals clearly", () => {
    expect(formatUkDate("2021-04-21")).toBe("21 April 2021");
    expect(formatPercentage("100.0000")).toBe("100");
    expect(formatPercentage("80.0000")).toBe("80");
    expect(formatPercentage("33.3300")).toBe("33.33");
    expect(formatPercentage("33.3333")).toBe("33.3333");
  });

  it("shows correction audit times on the UK calendar date", () => {
    expect(formatUkTimestamp("2026-06-01T23:30:00Z")).toBe(
      "2 June 2026 at 00:30",
    );
  });
});
