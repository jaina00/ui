import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type {
  BusinessObligations,
  HmrcBusiness,
  IncomeTaxObligation,
} from "@/features/hmrc-obligations/types";
import {
  daysUntilDeadline,
  formatUkLongDate,
  getQuarterForPeriodEnd,
  getQuarterlyStatus,
  getTaxYearForDate,
} from "@/features/hmrc-obligations/model";
import { BusinessIdentity } from "./business-card";

type AttentionItem = {
  obligation: IncomeTaxObligation;
  year: string;
  quarter: number | null;
};
type AttentionRow = {
  business: HmrcBusiness;
  items: AttentionItem[];
  earliest: string;
};

function attentionRows(
  businesses: HmrcBusiness[],
  groups: BusinessObligations[],
  today: string,
  kind: "overdue" | "due-soon",
): AttentionRow[] {
  return businesses
    .map((business) => {
      const obligations =
        groups.find(
          (group) =>
            group.businessId === business.businessId &&
            group.businessType === business.businessType,
        )?.obligations ?? [];
      const items = obligations
        .flatMap((obligation) => {
          const status = getQuarterlyStatus(obligation, today);
          if (
            kind === "overdue"
              ? status !== "overdue"
              : status !== "due-soon" && status !== "due-today"
          )
            return [];
          const year = getTaxYearForDate(obligation.period_end);
          return year
            ? [
                {
                  obligation,
                  year,
                  quarter: getQuarterForPeriodEnd(obligation.period_end),
                },
              ]
            : [];
        })
        .sort((a, b) =>
          a.obligation.due_date.localeCompare(b.obligation.due_date),
        );
      return { business, items, earliest: items[0]?.obligation.due_date ?? "" };
    })
    .filter((row) => row.items.length > 0)
    .sort((a, b) => a.earliest.localeCompare(b.earliest));
}

function AttentionGroup({
  rows,
  kind,
  enrolmentId,
  today,
  interactive,
}: {
  rows: AttentionRow[];
  kind: "overdue" | "due-soon";
  enrolmentId: string;
  today: string;
  interactive: boolean;
}) {
  if (rows.length === 0) return null;
  const overdue = kind === "overdue";
  return (
    <section className="mt-5">
      <h4
        className={`text-sm font-semibold ${overdue ? "text-destructive-foreground" : "text-warning-foreground"}`}
      >
        {overdue ? "Overdue" : "Due soon"}
      </h4>
      <div className="mt-2 divide-y">
        {rows.map(({ business, items }) => {
          const years = [...new Set(items.map((item) => item.year))];
          return (
            <div
              key={business.id}
              className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-2"
            >
              <div className="min-w-0 flex-1">
                <BusinessIdentity
                  business={business}
                  tone={overdue ? "error" : "warning"}
                />
                <div className="mt-2 space-y-2 pl-[3.25rem]">
                  {years.map((year) => (
                    <div
                      key={year}
                      className="flex flex-wrap items-center gap-2 text-sm"
                    >
                      <span className="text-muted-foreground min-w-17">
                        {year.replace("-", "–")}
                      </span>
                      {items
                        .filter((item) => item.year === year)
                        .map(({ obligation, quarter }) => (
                          <span
                            key={`${obligation.period_end}-${obligation.due_date}`}
                            className={`rounded-md px-2 py-1 text-xs ${overdue ? "bg-destructive/10 text-destructive-foreground" : "bg-warning/10 text-warning-foreground"}`}
                          >
                            {quarter
                              ? `Q${quarter}`
                              : `Period ending ${formatUkLongDate(obligation.period_end)}`}
                          </span>
                        ))}
                    </div>
                  ))}
                  <p
                    className={`text-xs ${overdue ? "text-destructive-foreground" : "text-warning-foreground"}`}
                  >
                    {overdue
                      ? `${items.length} overdue ${items.length === 1 ? "submission" : "submissions"}`
                      : items
                          .map(({ obligation, year, quarter }) => {
                            const days = daysUntilDeadline(
                              obligation.due_date,
                              today,
                            );
                            return `${year.replace("-", "–")} ${quarter ? `Q${quarter}` : `period ending ${formatUkLongDate(obligation.period_end)}`}: ${formatUkLongDate(obligation.due_date)} · ${days === 0 ? "Due today" : `Due in ${days} days`}`;
                          })
                          .join("; ")}
                  </p>
                </div>
              </div>
              {interactive ? (
                <Link
                  className="text-primary inline-flex items-center gap-1 text-sm font-semibold hover:underline"
                  href={`/hmrc/obligations?enrolmentId=${encodeURIComponent(enrolmentId)}&businessId=${encodeURIComponent(business.id)}&taxYear=${encodeURIComponent(items[0].year)}`}
                >
                  View details{" "}
                  <ChevronRight aria-hidden="true" className="size-4" />
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className="text-muted-foreground inline-flex items-center gap-1 text-sm font-semibold"
                >
                  View details{" "}
                  <ChevronRight aria-hidden="true" className="size-4" />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function AttentionRequired({
  businesses,
  groups,
  enrolmentId,
  today,
  interactive = true,
}: {
  businesses: HmrcBusiness[];
  groups: BusinessObligations[];
  enrolmentId: string;
  today: string;
  interactive?: boolean;
}) {
  const overdue = attentionRows(businesses, groups, today, "overdue");
  const dueSoon = attentionRows(businesses, groups, today, "due-soon");
  if (overdue.length === 0 && dueSoon.length === 0) return null;
  const overdueCount = overdue.reduce((sum, row) => sum + row.items.length, 0);
  const dueSoonCount = dueSoon.reduce((sum, row) => sum + row.items.length, 0);
  return (
    <section
      className="bg-card mt-6 rounded-2xl border p-5 sm:p-6"
      aria-labelledby="attention-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3
          id="attention-heading"
          className="text-brand-navy text-xl font-semibold"
        >
          Attention required
        </h3>
        <div className="flex gap-2 text-xs font-medium">
          {overdueCount > 0 && (
            <span className="bg-destructive/10 text-destructive-foreground rounded-full px-2.5 py-1">
              {overdueCount} overdue
            </span>
          )}
          {dueSoonCount > 0 && (
            <span className="bg-warning/10 text-warning-foreground rounded-full px-2.5 py-1">
              {dueSoonCount} due soon
            </span>
          )}
        </div>
      </div>
      <AttentionGroup
        rows={overdue}
        kind="overdue"
        enrolmentId={enrolmentId}
        today={today}
        interactive={interactive}
      />
      <AttentionGroup
        rows={dueSoon}
        kind="due-soon"
        enrolmentId={enrolmentId}
        today={today}
        interactive={interactive}
      />
    </section>
  );
}
