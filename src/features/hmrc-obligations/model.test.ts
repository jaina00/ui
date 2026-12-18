import { describe, expect, it } from "vitest";
import {
  filterAndSortObligations,
  getBusinessDisplayName,
  getCurrentUkTaxYear,
  getQuarterForPeriodEnd,
  getQuarterlyStatus,
  getTaxYearForDate,
  getUkTaxYearRange,
  isOverdue,
  summarizeObligations,
} from "./model";
import type { IncomeTaxObligation } from "./types";

const obligations: IncomeTaxObligation[] = [
  {
    period_start: "2026-07-06",
    period_end: "2026-10-05",
    due_date: "2026-11-07",
    status: "open",
    received_date: null,
  },
  {
    period_start: "2026-04-06",
    period_end: "2026-07-05",
    due_date: "2026-08-07",
    status: "open",
    received_date: null,
  },
  {
    period_start: "2025-04-06",
    period_end: "2026-04-05",
    due_date: "2026-01-31",
    status: "fulfilled",
    received_date: "2026-01-20",
  },
];

describe("property obligation calculations", () => {
  it("filters outstanding obligations and sorts by earliest deadline", () => {
    expect(
      filterAndSortObligations(obligations, "outstanding").map(
        ({ due_date }) => due_date,
      ),
    ).toEqual(["2026-08-07", "2026-11-07"]);
  });

  it("filters fulfilled obligations when requested", () => {
    expect(
      filterAndSortObligations(obligations, "fulfilled").map(
        ({ status }) => status,
      ),
    ).toEqual(["fulfilled"]);
  });

  it("marks an open obligation overdue only after its deadline has passed", () => {
    expect(isOverdue(obligations[1], "2026-08-08")).toBe(true);
    expect(isOverdue(obligations[1], "2026-08-07")).toBe(false);
    expect(isOverdue(obligations[2], "2026-02-01")).toBe(false);
  });

  it("summarizes due, overdue, and the next upcoming deadline", () => {
    expect(summarizeObligations(obligations, "2026-09-01")).toEqual({
      due: 1,
      overdue: 1,
      nextDeadline: "2026-11-07",
    });
  });

  it("uses the UK tax-year boundary and HMRC date range", () => {
    expect(getCurrentUkTaxYear(new Date("2026-04-05T12:00:00Z"))).toBe(
      "2025-26",
    );
    expect(getCurrentUkTaxYear(new Date("2026-04-06T12:00:00Z"))).toBe(
      "2026-27",
    );
    expect(getUkTaxYearRange("2026-27")).toEqual({
      fromDate: "2026-04-06",
      toDate: "2027-04-05",
      label: "2026-27",
    });
  });

  it("uses trading names for self-employment and UK Property for landlords", () => {
    expect(getBusinessDisplayName("self-employment", "Consulting")).toBe(
      "Consulting",
    );
    expect(getBusinessDisplayName("self-employment", "  ")).toBe(
      "Self-employment",
    );
    expect(getBusinessDisplayName("self-employment", null)).toBe(
      "Self-employment",
    );
    expect(getBusinessDisplayName("uk-property", "Rental property")).toBe(
      "UK Property",
    );
  });
});

describe("quarterly reporting status", () => {
  const open = obligations[0];

  it("gives HMRC fulfilment precedence over a past deadline", () => {
    expect(
      getQuarterlyStatus({ ...open, status: "fulfilled" }, "2027-01-01"),
    ).toBe("submitted");
    expect(getQuarterlyStatus(open, "2026-11-08")).toBe("overdue");
  });

  it("uses UK calendar days and includes exactly 30 days in due soon", () => {
    expect(getQuarterlyStatus(open, "2026-11-07")).toBe("due-today");
    expect(getQuarterlyStatus(open, "2026-10-08")).toBe("due-soon");
    expect(getQuarterlyStatus(open, "2026-10-07")).toBe("upcoming");
  });

  it("keeps unavailable obligations and invalid dates unknown", () => {
    expect(getQuarterlyStatus(undefined, "2026-10-08")).toBe("unknown");
    expect(getQuarterlyStatus({ ...open, due_date: "" }, "2026-10-08")).toBe(
      "unknown",
    );
  });

  it("maps standard and calendar period ends without inferring other quarters", () => {
    expect(getQuarterForPeriodEnd("2026-07-05")).toBe(1);
    expect(getQuarterForPeriodEnd("2026-06-30")).toBe(1);
    expect(getQuarterForPeriodEnd("2027-03-31")).toBe(4);
    expect(getQuarterForPeriodEnd("2026-08-01")).toBeNull();
    expect(getTaxYearForDate("2027-03-31")).toBe("2026-27");
  });
});
