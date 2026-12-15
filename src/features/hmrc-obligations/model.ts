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

export const DUE_SOON_DAYS = 30;

export type QuarterlyStatus =
  "submitted" | "overdue" | "due-today" | "due-soon" | "upcoming" | "unknown";

function calendarDay(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const day = Date.parse(`${value}T12:00:00Z`);
  return Number.isNaN(day) || new Date(day).toISOString().slice(0, 10) !== value
    ? null
    : day / 86_400_000;
}

export function daysUntilDeadline(
  dueDate: string,
  today = getUkDateString(),
): number | null {
  const due = calendarDay(dueDate);
  const current = calendarDay(today);
  return due === null || current === null ? null : due - current;
}

export function getQuarterlyStatus(
  obligation: IncomeTaxObligation | undefined,
  today = getUkDateString(),
): QuarterlyStatus {
  if (!obligation) return "unknown";
  if (obligation.status === "fulfilled") return "submitted";
  if (obligation.status !== "open") return "unknown";
  const days = daysUntilDeadline(obligation.due_date, today);
  if (days === null) return "unknown";
  if (days < 0) return "overdue";
  if (days === 0) return "due-today";
  if (days <= DUE_SOON_DAYS) return "due-soon";
  return "upcoming";
}

export function formatUkLongDate(value: string): string {
  if (calendarDay(value) === null) return value;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00Z`));
}

export function getTaxYearForDate(value: string): string | null {
  if (calendarDay(value) === null) return null;
  const year = Number(value.slice(0, 4));
  const start = value.slice(5) >= "04-06" ? year : year - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

// HMRC permits standard and calendar update periods. Both map to the same four quarters.
export function getQuarterForPeriodEnd(value: string): 1 | 2 | 3 | 4 | null {
  const end = value.slice(5);
  if (end === "07-05" || end === "06-30") return 1;
  if (end === "10-05" || end === "09-30") return 2;
  if (end === "01-05" || end === "12-31") return 3;
  if (end === "04-05" || end === "03-31") return 4;
  return null;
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
