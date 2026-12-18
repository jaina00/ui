import type {
  BusinessObligations,
  HmrcBusiness,
  HmrcEnrolment,
  IncomeTaxObligation,
} from "@/features/hmrc-obligations/types";
import type { IncomeTaxDashboardDataProvider } from "./provider";

export const mockScenarioNames = [
  "both",
  "overdue-only",
  "due-soon-only",
  "all-completed",
  "multiple-managed",
  "cross-year-overdue",
  "no-managed",
  "no-unmanaged",
  "missing-obligations",
  "reauthorisation-required",
] as const;
export type MockScenario = (typeof mockScenarioNames)[number];
export function isMockScenario(
  value: string | undefined,
): value is MockScenario {
  return mockScenarioNames.some((name) => name === value);
}

const enrolmentId = "11111111-1111-4111-8111-111111111111";
const baseEnrolment: HmrcEnrolment = {
  id: enrolmentId,
  taxEntityId: "22222222-2222-4222-8222-222222222222",
  displayName: "Abhishek Jain",
  serviceType: "mtd_income_tax",
  managementConfigured: true,
  obligationSyncStatus: "succeeded",
  connected: true,
};
const ukProperty: HmrcBusiness = {
  id: "33333333-3333-4333-8333-333333333333",
  businessId: "mock-uk-property-1",
  businessType: "uk-property",
  businessName: null,
  tradingName: null,
  managed: true,
};
const foreignProperty: HmrcBusiness = {
  id: "44444444-4444-4444-8444-444444444444",
  businessId: "mock-foreign-property-1",
  businessType: "foreign-property",
  businessName: null,
  tradingName: null,
  managed: true,
};
const companyX: HmrcBusiness = {
  id: "55555555-5555-4555-8555-555555555555",
  businessId: "mock-self-employment-1",
  businessType: "self-employment",
  businessName: "Company X",
  tradingName: "Company X",
  managed: false,
};
const periods = [
  ["2026-04-06", "2026-07-05", "2026-08-07"],
  ["2026-04-06", "2026-10-05", "2026-11-07"],
  ["2026-04-06", "2027-01-05", "2027-02-07"],
  ["2026-04-06", "2027-04-05", "2027-05-07"],
] as const;
function quarter(
  index: number,
  status: "open" | "fulfilled" = "open",
): IncomeTaxObligation {
  const [period_start, period_end, due_date] = periods[index];
  return {
    period_start,
    period_end,
    due_date,
    status,
    received_date:
      status === "fulfilled"
        ? ["2026-08-01", "2026-11-01", "2027-02-01", "2027-05-01"][index]
        : null,
  };
}
function group(
  business: HmrcBusiness,
  obligations: IncomeTaxObligation[],
): BusinessObligations {
  return {
    businessId: business.businessId,
    businessType: business.businessType,
    obligations,
  };
}

export interface MockDashboardFixture {
  enrolments: HmrcEnrolment[];
  businesses: HmrcBusiness[];
  obligations: BusinessObligations[];
  referenceDate: string;
}

export function getMockDashboardFixture(
  scenario: MockScenario = "both",
): MockDashboardFixture {
  const base = {
    enrolments: [{ ...baseEnrolment }],
    businesses: [{ ...ukProperty }, { ...foreignProperty }, { ...companyX }],
    obligations: [
      group(
        ukProperty,
        periods.map((_, index) => quarter(index)),
      ),
      group(
        foreignProperty,
        periods.map((_, index) =>
          quarter(index, index === 0 ? "fulfilled" : "open"),
        ),
      ),
    ],
    referenceDate: "2027-01-15",
  } satisfies MockDashboardFixture;
  switch (scenario) {
    case "overdue-only":
      return {
        ...base,
        obligations: base.obligations.map((item) => ({
          ...item,
          obligations: item.obligations.slice(0, 2),
        })),
      };
    case "due-soon-only":
      return {
        ...base,
        obligations: base.obligations.map((item) => ({
          ...item,
          obligations: item.obligations.slice(2),
        })),
      };
    case "all-completed":
      return {
        ...base,
        referenceDate: "2027-06-01",
        obligations: base.obligations.map((item) => ({
          ...item,
          obligations: periods.map((_, index) => quarter(index, "fulfilled")),
        })),
      };
    case "multiple-managed":
      return {
        ...base,
        businesses: base.businesses.map((business) => ({
          ...business,
          managed: true,
        })),
        obligations: [
          ...base.obligations,
          group(companyX, [quarter(0), quarter(1), quarter(2), quarter(3)]),
        ],
      };
    case "cross-year-overdue":
      return {
        ...base,
        obligations: base.obligations.map((item) =>
          item.businessId === ukProperty.businessId
            ? {
                ...item,
                obligations: [
                  ...item.obligations,
                  {
                    period_start: "2025-04-06",
                    period_end: "2025-07-05",
                    due_date: "2025-08-07",
                    status: "open",
                    received_date: null,
                  },
                ],
              }
            : item,
        ),
      };
    case "no-managed":
      return {
        ...base,
        businesses: base.businesses.map((business) => ({
          ...business,
          managed: false,
        })),
      };
    case "no-unmanaged":
      return {
        ...base,
        businesses: base.businesses.filter((business) => business.managed),
      };
    case "missing-obligations":
      return { ...base, obligations: [] };
    case "reauthorisation-required":
      return { ...base, enrolments: [{ ...baseEnrolment, connected: false }] };
    case "both":
      return base;
  }
}

export function createMockIncomeTaxDashboardData(
  scenario: MockScenario = "both",
): IncomeTaxDashboardDataProvider {
  const fixture = getMockDashboardFixture(scenario);
  return {
    mode: "mock",
    referenceDate: fixture.referenceDate,
    getEnrolments: async () => fixture.enrolments,
    getBusinesses: async () => fixture.businesses,
    getObligations: async () => fixture.obligations,
  };
}
