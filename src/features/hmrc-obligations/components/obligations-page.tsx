"use client";

import {
  Building2,
  CalendarClock,
  CircleAlert,
  ClipboardList,
  RefreshCw,
} from "lucide-react";
import {
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  createMtdIncomeTaxEnrolment,
  createTaxEntity,
  getHmrcBusinesses,
  getHmrcEnrolments,
  getTaxEntities,
  refreshHmrcBusinesses,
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
  initialCallbackStatus,
}: {
  initialEnrolmentId?: string;
  initialCallbackStatus?: "connected" | "failed";
}) {
  const queryClient = useQueryClient();
  const [currentTaxYear, today] = useSyncExternalStore(
    subscribeToUkClock,
    getUkClockSnapshot,
    getServerUkClockSnapshot,
  ).split("|");
  const [selectedTaxYear, setSelectedTaxYear] = useState<string | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [selectedEnrolmentId, setSelectedEnrolmentId] = useState<string | null>(
    initialEnrolmentId ?? null,
  );
  const [filter, setFilter] = useState<ObligationFilter>("outstanding");
  const [entityName, setEntityName] = useState("");
  const [nino, setNino] = useState("");

  const entitiesQuery = useQuery({
    queryKey: ["tax-entities"],
    queryFn: getTaxEntities,
    retry: false,
  });
  const enrolmentsQuery = useQuery({
    queryKey: ["hmrc", "enrolments"],
    queryFn: getHmrcEnrolments,
    retry: false,
  });
  const entityId =
    entitiesQuery.data?.find(({ id }) => id === selectedEntityId)?.id ??
    enrolmentsQuery.data?.find(({ id }) => id === selectedEnrolmentId)
      ?.taxEntityId ??
    entitiesQuery.data?.[0]?.id ??
    "";
  const entityEnrolments =
    enrolmentsQuery.data?.filter(
      (enrolment) => enrolment.taxEntityId === entityId,
    ) ?? [];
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
  const obligationsQuery = useHmrcObligations(taxYear, enrolmentId);
  const businessesQuery = useQuery({
    queryKey: ["hmrc", "businesses", enrolmentId],
    queryFn: () => getHmrcBusinesses(enrolmentId),
    enabled: Boolean(enrolmentId) && obligationsQuery.isSuccess,
    retry: false,
  });
  const createEntityMutation = useMutation({
    mutationFn: createTaxEntity,
    onSuccess: async (entity) => {
      setSelectedEntityId(entity.id);
      setSelectedEnrolmentId(null);
      setEntityName("");
      await queryClient.invalidateQueries({ queryKey: ["tax-entities"] });
    },
  });
  const createEnrolmentMutation = useMutation({
    mutationFn: ({
      taxEntityId,
      nino: submittedNino,
    }: {
      taxEntityId: string;
      nino: string;
    }) => createMtdIncomeTaxEnrolment(taxEntityId, submittedNino),
    onSuccess: async (enrolment) => {
      setSelectedEnrolmentId(enrolment.id);
      setNino("");
      await queryClient.invalidateQueries({ queryKey: ["hmrc", "enrolments"] });
    },
  });
  const refreshBusinessesMutation = useMutation({
    mutationFn: () => refreshHmrcBusinesses(enrolmentId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "businesses", enrolmentId],
        }),
        obligationsQuery.refetch(),
      ]);
    },
  });

  const allObligations = (obligationsQuery.data ?? []).flatMap(
    (group) => group.obligations,
  );
  const summary = summarizeObligations(allObligations, today);
  const filteredGroups = getBusinessObligations(
    obligationsQuery.data ?? [],
    filter,
  );

  function submitEntity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createEntityMutation.mutate(entityName.trim());
  }

  function submitEnrolment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (entityId) {
      createEnrolmentMutation.mutate({
        taxEntityId: entityId,
        nino: nino.trim(),
      });
    }
  }

  const selectedEntity = entitiesQuery.data?.find(({ id }) => id === entityId);
  const initialLoading =
    entitiesQuery.isPending || enrolmentsQuery.isPending || !today;

  return (
    <main className="bg-muted/30 min-h-dvh px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-col gap-6 border-b pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-muted-foreground mb-2 text-sm font-medium">
              HMRC · Making Tax Digital
            </p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Income tax businesses and obligations
            </h1>
            <p className="text-muted-foreground mt-3 max-w-2xl text-sm leading-6 sm:text-base">
              Connect your HMRC account to view registered businesses and
              reporting periods.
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
              <Button
                type="button"
                variant="outline"
                onClick={() => void obligationsQuery.refetch()}
                disabled={obligationsQuery.isFetching}
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-4 ${obligationsQuery.isFetching ? "animate-spin" : ""}`}
                />
                Refresh obligations
              </Button>
            </div>
          )}
        </header>

        {initialCallbackStatus === "connected" && (
          <p
            role="status"
            className="rounded-lg border border-green-600/30 bg-green-600/5 p-4 text-sm"
          >
            HMRC authorisation succeeded. Your registered businesses are ready
            to view.
          </p>
        )}
        {initialCallbackStatus === "failed" && (
          <p
            role="alert"
            className="border-destructive/30 bg-destructive/5 rounded-lg border p-4 text-sm"
          >
            HMRC authorisation was not completed. Try connecting again.
          </p>
        )}

        {initialLoading ? (
          <ObligationsLoadingState />
        ) : entitiesQuery.isError || enrolmentsQuery.isError ? (
          <section role="alert" className="rounded-xl border p-6">
            <h2 className="font-semibold">Couldn&apos;t load your tax setup</h2>
            <p className="text-muted-foreground mt-1 text-sm">
              {entitiesQuery.error?.message ??
                enrolmentsQuery.error?.message ??
                "Please try again."}
            </p>
          </section>
        ) : entitiesQuery.data?.length === 0 ? (
          <section className="bg-card rounded-xl border p-6 sm:p-8">
            <h2 className="text-lg font-semibold">
              Create an individual tax entity
            </h2>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              Start by creating the individual tax entity that will own this
              enrolment.
            </p>
            <form
              onSubmit={submitEntity}
              className="mt-5 flex max-w-xl flex-col gap-3 sm:flex-row"
            >
              <label className="sr-only" htmlFor="entity-name">
                Tax entity name
              </label>
              <input
                id="entity-name"
                value={entityName}
                onChange={(event) => setEntityName(event.target.value)}
                placeholder="Name, for example Alex Smith"
                required
                className="bg-background focus-visible:ring-ring h-10 min-w-0 flex-1 rounded-md border px-3 text-sm shadow-sm outline-none focus-visible:ring-2"
              />
              <Button
                type="submit"
                disabled={createEntityMutation.isPending || !entityName.trim()}
              >
                Create tax entity
              </Button>
            </form>
            {createEntityMutation.isError && (
              <p role="alert" className="text-destructive mt-3 text-sm">
                {createEntityMutation.error.message}
              </p>
            )}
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
                      setSelectedEntityId(event.target.value);
                      setSelectedEnrolmentId(null);
                    }}
                    className="bg-background focus-visible:ring-ring h-10 w-full rounded-md border px-3 text-sm shadow-sm outline-none focus-visible:ring-2"
                  >
                    {entitiesQuery.data?.map((entity) => (
                      <option key={entity.id} value={entity.id}>
                        {entity.displayName}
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

              {!enrolmentId && (
                <div className="mt-6 border-t pt-5">
                  <h2 className="font-semibold">
                    Configure MTD Income Tax enrolment
                  </h2>
                  <p className="text-muted-foreground mt-1 text-sm">
                    Enter the National Insurance number for this individual.
                  </p>
                  <form
                    onSubmit={submitEnrolment}
                    className="mt-4 flex max-w-xl flex-col gap-3 sm:flex-row"
                  >
                    <label className="sr-only" htmlFor="nino">
                      National Insurance number
                    </label>
                    <input
                      id="nino"
                      value={nino}
                      onChange={(event) => setNino(event.target.value)}
                      autoComplete="off"
                      placeholder="National Insurance number"
                      required
                      className="bg-background focus-visible:ring-ring h-10 min-w-0 flex-1 rounded-md border px-3 text-sm uppercase shadow-sm outline-none focus-visible:ring-2"
                    />
                    <Button
                      type="submit"
                      disabled={
                        createEnrolmentMutation.isPending || !nino.trim()
                      }
                    >
                      Save enrolment
                    </Button>
                  </form>
                  {createEnrolmentMutation.isError && (
                    <p role="alert" className="text-destructive mt-3 text-sm">
                      {createEnrolmentMutation.error.message}
                    </p>
                  )}
                </div>
              )}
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
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => refreshBusinessesMutation.mutate()}
                          disabled={
                            refreshBusinessesMutation.isPending ||
                            businessesQuery.isPending
                          }
                        >
                          <RefreshCw
                            aria-hidden="true"
                            className={`size-4 ${refreshBusinessesMutation.isPending ? "animate-spin" : ""}`}
                          />
                          Refresh businesses
                        </Button>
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
                      ) : businessesQuery.data.length === 0 ? (
                        <p className="text-muted-foreground mt-5 text-sm">
                          No registered income sources were returned by HMRC.
                        </p>
                      ) : (
                        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {businessesQuery.data.map((business) => (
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
                      {refreshBusinessesMutation.isError && (
                        <div className="mt-5">
                          <ObligationErrorState
                            error={refreshBusinessesMutation.error}
                            onRetry={() => refreshBusinessesMutation.mutate()}
                            isRetrying={refreshBusinessesMutation.isPending}
                            enrolmentId={enrolmentId}
                          />
                        </div>
                      )}
                    </section>

                    <section aria-label="Obligation summary">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-semibold">
                          {getUkTaxYearRange(taxYear).label} overview
                        </h2>
                        <p className="text-muted-foreground text-sm">
                          Retrieved directly from HMRC
                        </p>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <SummaryCard
                          label="Outstanding obligations"
                          value={String(summary.outstanding)}
                          icon={
                            <ClipboardList
                              aria-hidden="true"
                              className="size-4"
                            />
                          }
                        />
                        <SummaryCard
                          label="Overdue obligations"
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
                          label="Next upcoming deadline"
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
                            Reporting obligations by business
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
                      {filteredGroups.length === 0 ? (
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
                              ? `There are no outstanding income tax obligations for ${taxYear}.`
                              : `HMRC returned no obligations for ${taxYear} with this filter.`}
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
      aria-label={`${getBusinessTypeLabel(group.businessType)} obligations`}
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
