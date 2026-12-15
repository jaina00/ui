import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AttentionRequired } from "./attention-required";
import type {
  BusinessObligations,
  HmrcBusiness,
  IncomeTaxObligation,
} from "@/features/hmrc-obligations/types";

const property: HmrcBusiness = {
  id: "property-uuid",
  businessId: "HMRC-P",
  businessType: "uk-property",
  businessName: null,
  tradingName: null,
  managed: true,
};
const selfEmployment: HmrcBusiness = {
  id: "self-uuid",
  businessId: "HMRC-S",
  businessType: "self-employment",
  businessName: "Studio",
  tradingName: "Studio",
  managed: true,
};
function obligation(
  period_end: string,
  due_date: string,
  status: "open" | "fulfilled" = "open",
): IncomeTaxObligation {
  return {
    period_start: "2025-04-06",
    period_end,
    due_date,
    status,
    received_date: status === "fulfilled" ? "2025-07-01" : null,
  };
}
function show(
  groups: BusinessObligations[],
  businesses = [property, selfEmployment],
) {
  return render(
    <AttentionRequired
      businesses={businesses}
      groups={groups}
      enrolmentId="enrolment-uuid"
      today="2026-10-15"
    />,
  );
}

describe("Attention required", () => {
  afterEach(cleanup);
  it("hides empty attention and excludes fulfilled obligations with past deadlines", () => {
    show([
      {
        businessId: "HMRC-P",
        businessType: "uk-property",
        obligations: [obligation("2025-07-05", "2025-08-07", "fulfilled")],
      },
    ]);
    expect(
      screen.queryByRole("heading", { name: "Attention required" }),
    ).not.toBeInTheDocument();
  });

  it("groups overdue quarters across tax years and shows due soon for the same business", () => {
    show([
      {
        businessId: "HMRC-P",
        businessType: "uk-property",
        obligations: [
          obligation("2025-07-05", "2025-08-07"),
          obligation("2025-10-05", "2025-11-07"),
          obligation("2026-07-05", "2026-08-07"),
          obligation("2026-10-05", "2026-10-15"),
        ],
      },
    ]);
    const attention = screen.getByRole("heading", {
      name: "Attention required",
    }).parentElement?.parentElement;
    expect(within(attention!).getByText("3 overdue")).toBeVisible();
    expect(within(attention!).getByText("1 due soon")).toBeVisible();
    const overdue = screen.getByRole("heading", {
      name: "Overdue",
    }).parentElement!;
    expect(within(overdue).getByText("2025–26")).toBeVisible();
    expect(within(overdue).getByText("2026–27")).toBeVisible();
    expect(within(overdue).getByText("3 overdue submissions")).toBeVisible();
    const due = screen.getByRole("heading", {
      name: "Due soon",
    }).parentElement!;
    expect(within(due).getByText(/Due today/)).toBeVisible();
    expect(within(due).getByText(/15 October 2026/)).toBeVisible();
  });

  it("sorts attention by earliest deadline and ignores unmanaged businesses", () => {
    const groups: BusinessObligations[] = [
      {
        businessId: "HMRC-P",
        businessType: "uk-property",
        obligations: [obligation("2026-07-05", "2026-08-07")],
      },
      {
        businessId: "HMRC-S",
        businessType: "self-employment",
        obligations: [obligation("2025-07-05", "2025-08-07")],
      },
    ];
    const first = show(groups);
    const overdue = screen.getByRole("heading", {
      name: "Overdue",
    }).parentElement!;
    expect(
      within(overdue)
        .getAllByText(/Studio|UK property/)
        .map((node) => node.textContent),
    ).toEqual(["Studio", "UK property"]);
    first.unmount();
    show(groups, [property]);
    expect(screen.getAllByText("1 overdue")).toHaveLength(1);
  });
});
