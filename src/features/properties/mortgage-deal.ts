import type { MortgageRecord } from "./api";
import { ukToday } from "./property-formatting";

type MortgageDealDate = Pick<MortgageRecord, "dealEndMonth" | "dealEndYear">;

export function mortgageDealInfo(
  mortgage: MortgageDealDate,
  referenceDate = ukToday(),
) {
  const { dealEndMonth: month, dealEndYear: year } = mortgage;
  if (month === null || year === null) {
    return {
      endDate: "Not provided",
      remaining: "—",
      urgency: "neutral" as const,
      withinSixMonths: false,
    };
  }

  const [currentYear, currentMonth] = referenceDate.split("-").map(Number);
  const months = (year - currentYear) * 12 + month - currentMonth;
  const endDate = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
  const remaining =
    months < 0
      ? "Deal end date passed"
      : months === 0
        ? "Ends this month"
        : months < 12
          ? `${months} ${months === 1 ? "month" : "months"}`
          : `${Math.floor(months / 12)} ${Math.floor(months / 12) === 1 ? "year" : "years"}${months % 12 ? `, ${months % 12} ${months % 12 === 1 ? "month" : "months"}` : ""}`;

  return {
    endDate,
    remaining,
    urgency:
      months < 3
        ? ("urgent" as const)
        : months <= 6
          ? ("warning" as const)
          : ("neutral" as const),
    withinSixMonths: months >= 0 && months <= 6,
  };
}
