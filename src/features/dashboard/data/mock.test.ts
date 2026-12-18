import { describe, expect, it } from "vitest";
import { getQuarterlyStatus } from "@/features/hmrc-obligations/model";
import { getMockDashboardFixture, mockScenarioNames } from "./mock";

function statuses(scenario: Parameters<typeof getMockDashboardFixture>[0]) {
  const fixture = getMockDashboardFixture(scenario);
  return fixture.obligations.flatMap((group) =>
    group.obligations.map((obligation) => ({
      businessId: group.businessId,
      periodEnd: obligation.period_end,
      status: getQuarterlyStatus(obligation, fixture.referenceDate),
    })),
  );
}

describe("Income Tax dashboard fixtures", () => {
  it("derives the requested default overdue and due soon counts from obligations", () => {
    const fixture = getMockDashboardFixture();
    expect(fixture.enrolments[0].displayName).toBe("Abhishek Jain");
    expect(fixture.referenceDate).toBe("2027-01-15");
    expect(
      fixture.businesses.map((business) => [
        business.businessType,
        business.managed,
      ]),
    ).toEqual([
      ["uk-property", true],
      ["foreign-property", true],
      ["self-employment", false],
    ]);
    const result = statuses("both");
    expect(result.filter((item) => item.status === "overdue")).toHaveLength(3);
    expect(result.filter((item) => item.status === "due-soon")).toHaveLength(2);
    expect(result.filter((item) => item.status === "submitted")).toHaveLength(
      1,
    );
    expect(result.filter((item) => item.status === "upcoming")).toHaveLength(2);
    expect(
      result
        .filter((item) => item.periodEnd === "2027-01-05")
        .map((item) => item.status),
    ).toEqual(["due-soon", "due-soon"]);
  });

  it("keeps additional scenarios selectable and internally consistent", () => {
    expect(mockScenarioNames).toHaveLength(10);
    expect(
      statuses("overdue-only").some((item) => item.status === "due-soon"),
    ).toBe(false);
    expect(
      statuses("due-soon-only").some((item) => item.status === "overdue"),
    ).toBe(false);
    expect(
      statuses("all-completed").every((item) => item.status === "submitted"),
    ).toBe(true);
    expect(
      getMockDashboardFixture("multiple-managed").businesses.every(
        (business) => business.managed,
      ),
    ).toBe(true);
    expect(
      statuses("cross-year-overdue").some(
        (item) => item.periodEnd === "2025-07-05" && item.status === "overdue",
      ),
    ).toBe(true);
    expect(
      getMockDashboardFixture("no-managed").businesses.every(
        (business) => !business.managed,
      ),
    ).toBe(true);
    expect(
      getMockDashboardFixture("no-unmanaged").businesses.every(
        (business) => business.managed,
      ),
    ).toBe(true);
    expect(getMockDashboardFixture("missing-obligations").obligations).toEqual(
      [],
    );
    expect(
      getMockDashboardFixture("reauthorisation-required").enrolments[0]
        .connected,
    ).toBe(false);
  });
});
