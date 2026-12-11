"use client";

import {
  Building2,
  CalendarClock,
  CircleAlert,
  ClipboardList,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getHmrcBusinesses,
  getHmrcEnrolments,
  refreshHmrcObligations,
} from "../api";
import {
  filterAndSortObligations,
  formatUkDate,
  getCurrentUkTaxYear,
  getUkDateString,
  getUkTaxYearRange,
  summarizeObligations,
} from "../model";
import type { BusinessObligations, ObligationFilter } from "../types";
import { useHmrcObligations } from "../hooks/use-hmrc-obligations";
import {
  ObligationErrorState,
  ObligationsLoadingState,
} from "./obligation-state";
import { ObligationsTable } from "./obligations-table";

const FILTERS: { value: ObligationFilter; label: string }[] = [
  { value: "outstanding", label: "Updates due" },
  { value: "all", label: "All reporting deadlines" },
  { value: "fulfilled", label: "Submitted updates" },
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

function getBusinessTypeLabel(value: string) {
  switch (value) {
    case "uk-property":
      return "UK property";
    case "foreign-property":
      return "Foreign property";
    case "self-employment":
      return "Self-employment";
    case "property-unspecified":
      return "Property";
    default:
      return value;
  }
}

function getBusinessObligations(
  groups: BusinessObligations[],
  filter: ObligationFilter,
) {
  return groups
    .map((group) => ({
      ...group,
      obligations: filterAndSortObligations(group.obligations, filter),
    }))
    .filter(({ obligations }) => obligations.length > 0);
}

export function ObligationsPage({
  initialEnrolmentId,
}: {
  initialEnrolmentId?: string;
}) {
  const queryClient = useQueryClient();
  const [currentTaxYear, today] = useSyncExternalStore(
    subscribeToUkClock,
    getUkClockSnapshot,
    getServerUkClockSnapshot,
  ).split("|");
  const [selectedTaxYear, setSelectedTaxYear] = useState<string | null>(null);
  const [selectedEnrolmentId, setSelectedEnrolmentId] = useState<string | null>(
    initialEnrolmentId ?? null,
  );
  const [filter, setFilter] = useState<ObligationFilter>("outstanding");

  const enrolmentsQuery = useQuery({
    queryKey: ["hmrc", "enrolments"],
    queryFn: getHmrcEnrolments,
    retry: false,
  });
  const enrolments =
    enrolmentsQuery.data?.filter(
      ({ serviceType }) => serviceType === "mtd_income_tax",
    ) ?? [];
  const entityIds = [
    ...new Set(enrolments.map(({ taxEntityId }) => taxEntityId)),
  ];
  const entityId =
    entityIds.find(
      (id) =>
        enrolments.find(
          ({ id: enrolmentId }) => enrolmentId === selectedEnrolmentId,
        )?.taxEntityId === id,
    ) ??
    entityIds[0] ??
    "";
  const entityEnrolments = enrolments.filter(
    (enrolment) => enrolment.taxEntityId === entityId,
  );
  const enrolmentId =
    entityEnrolments.find(({ id }) => id === selectedEnrolmentId)?.id ??
    entityEnrolments[0]?.id ??
    "";
  const taxYear = selectedTaxYear ?? currentTaxYear;
  const taxYears = currentTaxYear
    ? Array.from({ length: 6 }, (_, index) => {
        const startYear = Number(currentTaxYear.slice(0, 4)) - index;
        return `${startYear}-${String(startYear + 1).slice(-2)}`;
      })
    : [];
  const obligationsQuery = useHmrcObligations(
    taxYear,
    enrolmentId,
    "uk-property",
  );
  const businessesQuery = useQuery({
    queryKey: ["hmrc", "businesses", enrolmentId],
    queryFn: () => getHmrcBusinesses(enrolmentId),
    enabled: Boolean(enrolmentId),
    retry: false,
  });
  const refreshMutation = useMutation({
    mutationFn: () => refreshHmrcObligations(enrolmentId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "businesses", enrolmentId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "obligations", enrolmentId],
        }),
      ]);
    },
  });

  const landlordObligations = (obligationsQuery.data ?? []).filter(
    (group) => group.businessType === "uk-property",
  );
  const allObligations = landlordObligations.flatMap(
    (group) => group.obligations,
  );
  const summary = summarizeObligations(allObligations, today);
  const filteredGroups = getBusinessObligations(landlordObligations, filter);

  const selectedEntity = enrolments.find(
    ({ taxEntityId }) => taxEntityId === entityId,
  );
  const selectedEnrolment = enrolments.find(({ id }) => id === enrolmentId);
  const ukPropertyBusinesses =
    businessesQuery.data?.filter(
      (business) => business.businessType === "uk-property",
    ) ?? [];
  const initialLoading = enrolmentsQuery.isPending || !today;

  return (
    <main className="bg-muted/30 min-h-dvh px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-col gap-6 border-b pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-muted-foreground mb-2 text-sm font-medium">
              HMRC · Making Tax Digital
            </p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Reporting deadlines
            </h1>
            <p className="text-muted-foreground mt-3 max-w-2xl text-sm leading-6 sm:text-base">
              Review your UK property reporting deadlines and submitted updates.
            </p>
          </div>
          {enrolmentId && (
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
              {selectedEnrolment?.connected ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => refreshMutation.mutate()}
                  disabled={refreshMutation.isPending}
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={`size-4 ${refreshMutation.isPending ? "animate-spin" : ""}`}
                  />
                  {refreshMutation.isPending
                    ? "Refreshing…"
                    : "Refresh from HMRC"}
                </Button>
              ) : null}
            </div>
          )}
        </header>

        {initialLoading ? (
          <ObligationsLoadingState />
        ) : enrolmentsQuery.isError ? (
          <section role="alert" className="rounded-xl border p-6">
            <h2 className="font-semibold">Couldn&apos;t load your tax setup</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              {enrolmentsQuery.error.message || "Please try again."}
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-4"
              disabled={enrolmentsQuery.isFetching}
              onClick={() => void enrolmentsQuery.refetch()}
            >
              Try again
            </Button>
          </section>
        ) : entityEnrolments.length === 0 ? (
          <section className="bg-card rounded-xl border p-6 sm:p-8">
            <h2 className="text-lg font-semibold">
              No MTD for Landlords service is configured
            </h2>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              Set up a tax service before viewing reporting deadlines.
            </p>
            <Link
              href="/dashboard"
              className="bg-primary text-primary-foreground hover:bg-primary/80 focus-visible:ring-ring mt-5 inline-flex min-h-10 items-center justify-center rounded-lg px-4 text-sm font-medium outline-none focus-visible:ring-3"
            >
              Go to tax services
            </Link>
          </section>
        ) : (
          <>
            <section className="bg-card rounded-xl border p-5 sm:p-6">
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="tax-entity"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Individual tax entity
                  </label>
                  <select
                    id="tax-entity"
                    value={entityId}
                    onChange={(event) => {
                      setSelectedEnrolmentId(null);
                      const nextEnrolment = enrolments.find(
                        ({ taxEntityId }) => taxEntityId === event.target.value,
                      );
                      if (nextEnrolment) {
                        setSelectedEnrolmentId(nextEnrolment.id);
                      }
                    }}
                    className="bg-background focus-visible:ring-ring h-10 w-full rounded-md border px-3 text-sm shadow-sm outline-none focus-visible:ring-2"
                  >
                    {entityIds.map((id) => (
                      <option key={id} value={id}>
                        {enrolments.find(
                          ({ taxEntityId }) => taxEntityId === id,
                        )?.displayName ?? "Taxpayer"}
                      </option>
                    ))}
                  </select>
                </div>
                {entityEnrolments.length > 1 && (
                  <div>
                    <label
                      htmlFor="tax-enrolment"
                      className="mb-1.5 block text-sm font-medium"
                    >
                      MTD Income Tax enrolment
                    </label>
                    <select
                      id="tax-enrolment"
                      value={enrolmentId}
                      onChange={(event) =>
                        setSelectedEnrolmentId(event.target.value)
                      }
                      className="bg-background focus-visible:ring-ring h-10 w-full rounded-md border px-3 text-sm shadow-sm outline-none focus-visible:ring-2"
                    >
                      {entityEnrolments.map((enrolment) => (
                        <option key={enrolment.id} value={enrolment.id}>
                          {enrolment.displayName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </section>

            {enrolmentId && (
              <>
                {obligationsQuery.isPending ? (
                  <ObligationsLoadingState />
                ) : obligationsQuery.error ? (
                  <ObligationErrorState
                    error={obligationsQuery.error}
                    onRetry={() => void obligationsQuery.refetch()}
                    isRetrying={obligationsQuery.isFetching}
                    enrolmentId={enrolmentId}
                  />
                ) : (
                  <>
                    {!selectedEnrolment?.connected && (
                      <section className="bg-card rounded-xl border p-5 sm:p-6">
                        <h2 className="font-semibold">
                          HMRC account not connected
                        </h2>
                        <p className="text-muted-foreground mt-1 text-sm">
                          You can still view saved reporting deadlines. Connect
                          to HMRC to refresh them.
                        </p>
                        <form
                          action="/api/hmrc/oauth/start"
                          method="post"
                          className="mt-4"
                        >
                          <input
                            type="hidden"
                            name="enrolment_id"
                            value={enrolmentId}
                          />
                          <Button type="submit">Connect to HMRC</Button>
                        </form>
                      </section>
                    )}
                    {refreshMutation.error && (
                      <ObligationErrorState
                        error={refreshMutation.error}
                        onRetry={() => refreshMutation.mutate()}
                        isRetrying={refreshMutation.isPending}
                        enrolmentId={enrolmentId}
                      />
                    )}
                    <section
                      aria-labelledby="businesses-heading"
                      className="bg-card rounded-xl border p-5 sm:p-6"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h2
                            id="businesses-heading"
                            className="text-lg font-semibold"
                          >
                            Registered HMRC businesses
                          </h2>
                          <p className="text-muted-foreground mt-1 text-sm">
                            {selectedEntity?.displayName}
                          </p>
                        </div>
                      </div>
                      {businessesQuery.isPending ? (
                        <p
                          role="status"
                          className="text-muted-foreground mt-5 text-sm"
                        >
                          Loading businesses…
                        </p>
                      ) : businessesQuery.isError ? (
                        <p
                          role="alert"
                          className="text-destructive mt-5 text-sm"
                        >
                          {businessesQuery.error.message}
                        </p>
                      ) : ukPropertyBusinesses.length === 0 ? (
                        <p className="text-muted-foreground mt-5 text-sm">
                          No registered income sources were returned by HMRC.
                        </p>
                      ) : (
                        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {ukPropertyBusinesses.map((business) => (
                            <li
                              key={business.id}
                              className="rounded-lg border p-4"
                            >
                              <div className="flex items-start gap-3">
                                <Building2
                                  aria-hidden="true"
                                  className="text-muted-foreground mt-0.5 size-4 shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="font-medium">
                                    {business.businessName ??
                                      getBusinessTypeLabel(
                                        business.businessType,
                                      )}
                                  </p>
                                  <p className="text-muted-foreground mt-1 text-sm">
                                    {getBusinessTypeLabel(
                                      business.businessType,
                                    )}
                                  </p>
                                  <p className="text-muted-foreground mt-1 text-xs break-all">
                                    {business.businessId}
                                  </p>
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>

                    <section aria-label="Reporting deadline summary">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-semibold">
                          {getUkTaxYearRange(taxYear).label} overview
                        </h2>
                        <p className="text-muted-foreground text-sm">
                          Saved from HMRC
                        </p>
                      </div>
                      {allObligations.length > 0 ? (
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                          <SummaryCard
                            label="Updates due"
                            value={String(summary.due)}
                            icon={
                              <ClipboardList
                                aria-hidden="true"
                                className="size-4"
                              />
                            }
                          />
                          <SummaryCard
                            label="Overdue updates"
                            value={String(summary.overdue)}
                            icon={
                              <CircleAlert
                                aria-hidden="true"
                                className="size-4"
                              />
                            }
                            alert={summary.overdue > 0}
                          />
                          <SummaryCard
                            label="Next reporting deadline"
                            value={
                              summary.nextDeadline
                                ? formatUkDate(summary.nextDeadline)
                                : "—"
                            }
                            icon={
                              <CalendarClock
                                aria-hidden="true"
                                className="size-4"
                              />
                            }
                          />
                        </div>
                      ) : (
                        <p className="text-muted-foreground text-sm">
                          No UK property reporting deadlines are saved for this
                          tax year.
                        </p>
                      )}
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
                            Reporting deadlines by UK property business
                          </h2>
                          <p className="text-muted-foreground mt-1 text-sm">
                            Reporting period, due date, and fulfilment status.
                          </p>
                        </div>
                        <div>
                          <label
                            htmlFor="obligation-filter"
                            className="sr-only"
                          >
                            Filter reporting deadlines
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
                      {filteredGroups.length === 0 ? (
                        <div className="px-6 py-14 text-center">
                          <ClipboardList
                            aria-hidden="true"
                            className="text-muted-foreground mx-auto size-8"
                          />
                          <h3 className="mt-4 font-semibold">
                            {filter === "outstanding"
                              ? "No updates due"
                              : "No reporting deadlines found"}
                          </h3>
                          <p className="text-muted-foreground mt-1 text-sm">
                            {filter === "outstanding"
                              ? `There are no UK property updates due for ${taxYear}.`
                              : `No UK property reporting deadlines were found for ${taxYear} with this filter.`}
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y">
                          {filteredGroups.map((group) => (
                            <BusinessObligationGroup
                              key={`${group.businessType}-${group.businessId}`}
                              group={group}
                              businessName={
                                businessesQuery.data?.find(
                                  ({ businessId }) =>
                                    businessId === group.businessId,
                                )?.businessName
                              }
                              today={today}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function BusinessObligationGroup({
  group,
  businessName,
  today,
}: {
  group: BusinessObligations;
  businessName?: string | null;
  today: string;
}) {
  return (
    <section
      aria-label={`${getBusinessTypeLabel(group.businessType)} reporting deadlines`}
    >
      <div className="px-5 pt-5 sm:px-6">
        <h3 className="font-semibold">
          {businessName ?? getBusinessTypeLabel(group.businessType)}
        </h3>
        <p className="text-muted-foreground mt-1 text-xs">
          {getBusinessTypeLabel(group.businessType)} · {group.businessId}
        </p>
      </div>
      <ObligationsTable obligations={group.obligations} today={today} />
    </section>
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
