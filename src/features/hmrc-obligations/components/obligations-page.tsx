"use client";

import {
  CalendarClock,
  CircleAlert,
  ClipboardList,
  RefreshCw,
} from "lucide-react";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePropertyObligations } from "../hooks/use-property-obligations";
import { useHmrcEnrolments } from "../hooks/use-hmrc-enrolments";
import {
  filterAndSortObligations,
  formatUkDate,
  getCurrentUkTaxYear,
  getUkDateString,
  getUkTaxYearRange,
  summarizeObligations,
} from "../model";
import type { ObligationFilter } from "../types";
import {
  ObligationErrorState,
  ObligationsLoadingState,
} from "./obligation-state";
import { ObligationsTable } from "./obligations-table";

const FILTERS: { value: ObligationFilter; label: string }[] = [
  { value: "outstanding", label: "Outstanding" },
  { value: "all", label: "All obligations" },
  { value: "fulfilled", label: "Fulfilled" },
];

function subscribeToUkClock(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

function getUkClockSnapshot() {
  return `${getCurrentUkTaxYear()}|${getUkDateString()}`;
}

function getServerUkClockSnapshot() {
  return "|";
}

export function ObligationsPage({
  initialEnrolmentId,
}: {
  initialEnrolmentId?: string;
}) {
  const [currentTaxYear, today] = useSyncExternalStore(
    subscribeToUkClock,
    getUkClockSnapshot,
    getServerUkClockSnapshot,
  ).split("|");
  const [selectedTaxYear, setSelectedTaxYear] = useState<string | null>(null);
  const [selectedEnrolmentId, setSelectedEnrolmentId] = useState<string | null>(
    null,
  );
  const [filter, setFilter] = useState<ObligationFilter>("outstanding");
  const {
    data: enrolments,
    error: enrolmentsError,
    isPending: areEnrolmentsPending,
  } = useHmrcEnrolments();
  const preferredEnrolmentId = selectedEnrolmentId ?? initialEnrolmentId;
  const enrolmentId =
    enrolments?.find(({ id }) => id === preferredEnrolmentId)?.id ??
    enrolments?.[0]?.id ??
    "";
  const taxYear = selectedTaxYear ?? currentTaxYear;
  const taxYears = currentTaxYear
    ? Array.from({ length: 6 }, (_, index) => {
        const startYear = Number(currentTaxYear.slice(0, 4)) - index;
        return `${startYear}-${String(startYear + 1).slice(-2)}`;
      })
    : [];
  const { data, error, isPending, isFetching, refetch } =
    usePropertyObligations(taxYear, enrolmentId);
  const summary = useMemo(
    () => summarizeObligations(data ?? [], today),
    [data, today],
  );
  const filteredObligations = useMemo(
    () => filterAndSortObligations(data ?? [], filter),
    [data, filter],
  );

  return (
    <main className="bg-muted/30 min-h-dvh px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-col gap-6 border-b pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-muted-foreground mb-2 text-sm font-medium">
              HMRC · Making Tax Digital
            </p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Property obligations
            </h1>
            <p className="text-muted-foreground mt-3 max-w-2xl text-sm leading-6 sm:text-base">
              Review your Making Tax Digital property income reporting periods,
              deadlines, and submission status.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div>
              <label
                htmlFor="tax-year"
                className="mb-1.5 block text-sm font-medium"
              >
                Tax year
              </label>
              <select
                id="tax-year"
                value={taxYear}
                onChange={(event) => setSelectedTaxYear(event.target.value)}
                disabled={!taxYear}
                className="bg-background focus-visible:ring-ring h-10 min-w-36 rounded-md border px-3 text-sm shadow-sm outline-none focus-visible:ring-2"
              >
                {taxYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-4 ${isFetching ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        </header>

        {enrolments && enrolmentId && enrolments.length > 1 && (
          <div className="max-w-sm">
            <label
              htmlFor="tax-enrolment"
              className="mb-1.5 block text-sm font-medium"
            >
              Tax enrolment
            </label>
            <select
              id="tax-enrolment"
              value={enrolmentId}
              onChange={(event) => setSelectedEnrolmentId(event.target.value)}
              className="bg-background focus-visible:ring-ring h-10 w-full rounded-md border px-3 text-sm shadow-sm outline-none focus-visible:ring-2"
            >
              {enrolments.map((enrolment) => (
                <option key={enrolment.id} value={enrolment.id}>
                  {enrolment.displayName}
                </option>
              ))}
            </select>
          </div>
        )}

        {areEnrolmentsPending || (enrolmentId && isPending) || !today ? (
          <ObligationsLoadingState />
        ) : enrolmentsError ? (
          <section role="alert" className="rounded-xl border p-6">
            <h2 className="font-semibold">Couldn&apos;t load tax enrolments</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              {enrolmentsError.message}
            </p>
          </section>
        ) : !enrolmentId ? (
          <section className="bg-card rounded-xl border p-6">
            <h2 className="font-semibold">No tax enrolments available</h2>
            <p className="text-muted-foreground mt-1 text-sm leading-6">
              Create and configure a Making Tax Digital income tax enrolment
              before connecting it to HMRC.
            </p>
          </section>
        ) : error ? (
          <ObligationErrorState
            error={error}
            onRetry={() => void refetch()}
            isRetrying={isFetching}
            enrolmentId={enrolmentId}
          />
        ) : (
          <>
            <section aria-label="Obligation summary">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">
                  {getUkTaxYearRange(taxYear).label} overview
                </h2>
                <p className="text-muted-foreground text-sm">
                  Updated from HMRC when refreshed
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <SummaryCard
                  label="Outstanding obligations"
                  value={String(summary.outstanding)}
                  icon={<ClipboardList aria-hidden="true" className="size-4" />}
                />
                <SummaryCard
                  label="Overdue obligations"
                  value={String(summary.overdue)}
                  icon={<CircleAlert aria-hidden="true" className="size-4" />}
                  alert={summary.overdue > 0}
                />
                <SummaryCard
                  label="Next upcoming deadline"
                  value={
                    summary.nextDeadline
                      ? formatUkDate(summary.nextDeadline)
                      : "—"
                  }
                  icon={<CalendarClock aria-hidden="true" className="size-4" />}
                />
              </div>
            </section>

            <section
              aria-labelledby="obligations-list-heading"
              className="bg-card overflow-hidden rounded-xl border shadow-sm"
            >
              <div className="flex flex-col gap-4 border-b p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div>
                  <h2
                    id="obligations-list-heading"
                    className="text-lg font-semibold"
                  >
                    Reporting periods
                  </h2>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {filter === "outstanding"
                      ? "Outstanding obligations are shown first, earliest deadline first."
                      : "Obligations for the selected tax year, ordered by deadline."}
                  </p>
                </div>
                <div>
                  <label htmlFor="obligation-filter" className="sr-only">
                    Filter obligations
                  </label>
                  <select
                    id="obligation-filter"
                    value={filter}
                    onChange={(event) => {
                      const selected = FILTERS.find(
                        ({ value }) => value === event.target.value,
                      );
                      if (selected) setFilter(selected.value);
                    }}
                    className="bg-background focus-visible:ring-ring h-10 min-w-40 rounded-md border px-3 text-sm shadow-sm outline-none focus-visible:ring-2"
                  >
                    {FILTERS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredObligations.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <ClipboardList
                    aria-hidden="true"
                    className="text-muted-foreground mx-auto size-8"
                  />
                  <h3 className="mt-4 font-semibold">
                    {filter === "outstanding"
                      ? "No outstanding obligations"
                      : "No obligations found"}
                  </h3>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {filter === "outstanding"
                      ? `There are no outstanding property obligations for ${taxYear}.`
                      : `HMRC returned no obligations for ${taxYear} with this filter.`}
                  </p>
                </div>
              ) : (
                <ObligationsTable
                  obligations={filteredObligations}
                  today={today}
                />
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  alert = false,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  alert?: boolean;
}) {
  return (
    <div className="bg-card rounded-xl border p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm font-medium">{label}</p>
        <span className="text-muted-foreground">{icon}</span>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <p
          className={`text-2xl font-semibold tracking-tight tabular-nums ${alert ? "text-destructive" : ""}`}
        >
          {value}
        </p>
        {alert && <Badge variant="destructive">Action needed</Badge>}
      </div>
    </div>
  );
}
