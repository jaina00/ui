import type {
  ObligationFilter,
  IncomeTaxObligation,
  TaxYearRange,
} from "./types";

export function getUkDateString(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function getCurrentUkTaxYear(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  const startYear = month > 4 || (month === 4 && day >= 6) ? year : year - 1;

  return `${startYear}-${String(startYear + 1).slice(-2)}`;
}

export function getUkTaxYearRange(taxYear: string): TaxYearRange {
  const match = /^(\d{4})-(\d{2})$/.exec(taxYear);
  if (!match) {
    throw new Error(`Invalid UK tax year: ${taxYear}`);
  }

  const startYear = Number(match[1]);
  const endYear = Number(match[2]);
  if (endYear !== (startYear + 1) % 100) {
    throw new Error(`Invalid UK tax year: ${taxYear}`);
  }

  return {
    fromDate: `${startYear}-04-06`,
    toDate: `${startYear + 1}-04-05`,
    label: taxYear,
  };
}

export function getAvailableTaxYears(
  now = new Date(),
  yearsBack = 5,
): string[] {
  const current = Number(getCurrentUkTaxYear(now).slice(0, 4));
  return Array.from({ length: yearsBack + 1 }, (_, index) => {
    const startYear = current - index;
    return `${startYear}-${String(startYear + 1).slice(-2)}`;
  });
}

export function formatUkDate(value: string): string {
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function getBusinessDisplayName(
  businessType: string,
  tradingName?: string | null,
): string {
  switch (businessType) {
    case "uk-property":
      return "UK Property";
    case "self-employment":
      return tradingName?.trim() || "Self-employment";
    case "foreign-property":
      return "Foreign property";
    case "property-unspecified":
      return "Property";
    default:
      return businessType;
  }
}

export function isOverdue(
  obligation: IncomeTaxObligation,
  today = getUkDateString(),
): boolean {
  return obligation.status === "open" && obligation.due_date < today;
}

export function filterAndSortObligations(
  obligations: IncomeTaxObligation[],
  filter: ObligationFilter,
): IncomeTaxObligation[] {
  return obligations
    .filter((obligation) => {
      if (filter === "outstanding") return obligation.status === "open";
      if (filter === "fulfilled") return obligation.status === "fulfilled";
      return true;
    })
    .sort(
      (left, right) =>
        left.due_date.localeCompare(right.due_date) ||
        left.period_start.localeCompare(right.period_start),
    );
}

export interface ObligationSummary {
  due: number;
  overdue: number;
  nextDeadline: string | null;
}

export function summarizeObligations(
  obligations: IncomeTaxObligation[],
  today = getUkDateString(),
): ObligationSummary {
  const outstanding = obligations.filter(
    (obligation) => obligation.status === "open",
  );
  const upcoming = outstanding
    .filter((obligation) => obligation.due_date >= today)
    .sort((left, right) => left.due_date.localeCompare(right.due_date));

  return {
    due: upcoming.length,
    overdue: outstanding.filter((obligation) => isOverdue(obligation, today))
      .length,
    nextDeadline: upcoming[0]?.due_date ?? null,
  };
}
