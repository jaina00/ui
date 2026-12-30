import { describe, expect, it } from "vitest";
import { mortgageDealInfo } from "./mortgage-deal";

const referenceDate = "2027-01-15";
const deal = (month: number | null, year: number | null) =>
  mortgageDealInfo({ dealEndMonth: month, dealEndYear: year }, referenceDate);

describe("mortgage deal end date", () => {
  it("handles missing dates and expired deals", () => {
    expect(deal(null, null)).toMatchObject({
      endDate: "Not provided",
      remaining: "—",
      urgency: "neutral",
      withinSixMonths: false,
    });
    expect(deal(12, 2026)).toMatchObject({
      remaining: "Deal end date passed",
      withinSixMonths: false,
    });
  });

  it("counts the current month through exactly six months, with the correct urgency", () => {
    expect(deal(1, 2027)).toMatchObject({
      remaining: "Ends this month",
      urgency: "urgent",
      withinSixMonths: true,
    });
    expect(deal(2, 2027)).toMatchObject({
      remaining: "1 month",
      urgency: "urgent",
    });
    expect(deal(3, 2027)).toMatchObject({
      remaining: "2 months",
      urgency: "urgent",
    });
    expect(deal(4, 2027)).toMatchObject({
      remaining: "3 months",
      urgency: "warning",
    });
    expect(deal(7, 2027)).toMatchObject({
      endDate: "July 2027",
      remaining: "6 months",
      urgency: "warning",
      withinSixMonths: true,
    });
    expect(deal(8, 2027)).toMatchObject({
      remaining: "7 months",
      urgency: "neutral",
      withinSixMonths: false,
    });
  });

  it("formats years and remaining months", () => {
    expect(deal(1, 2028).remaining).toBe("1 year");
    expect(deal(7, 2029).remaining).toBe("2 years, 6 months");
  });

  it("uses calendar months, including a UK month rollover", () => {
    expect(
      mortgageDealInfo({ dealEndMonth: 2, dealEndYear: 2027 }, "2027-01-31")
        .remaining,
    ).toBe("1 month");
    expect(
      mortgageDealInfo({ dealEndMonth: 2, dealEndYear: 2027 }, "2027-02-01")
        .remaining,
    ).toBe("Ends this month");
  });
});
