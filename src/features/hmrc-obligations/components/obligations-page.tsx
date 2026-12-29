"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api/client";
import {
  getHmrcBusinesses,
  getHmrcEnrolments,
  refreshHmrcEnrolment,
} from "../api";
import {
  filterAndSortObligations,
  getBusinessDisplayName,
  getCurrentUkTaxYear,
  getUkDateString,
  getUkTaxYearRange,
} from "../model";
import { useHmrcObligations } from "../hooks/use-hmrc-obligations";
import type { ObligationFilter } from "../types";
import { ConnectionForm, ObligationsLoadingState } from "./obligation-state";
import { ObligationsTable } from "./obligations-table";

export function ObligationsPage({
  initialEnrolmentId,
  initialBusinessId,
  initialTaxYear,
  initialResumeSync = false,
}: {
  initialEnrolmentId?: string;
  initialBusinessId?: string;
  initialTaxYear?: string;
  initialResumeSync?: boolean;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const resumed = useRef(false);
  const [enrolmentChoice, setEnrolmentChoice] = useState(
    initialEnrolmentId ?? "",
  );
  const [businessChoice, setBusinessChoice] = useState(initialBusinessId ?? "");
  const [taxYear, setTaxYear] = useState(() => {
    try {
      if (initialTaxYear) return getUkTaxYearRange(initialTaxYear).label;
    } catch {
      // Ignore an invalid URL value and use the current tax year.
    }
    return getCurrentUkTaxYear();
  });
  const [filter, setFilter] = useState<ObligationFilter>("outstanding");
  const enrolmentsQuery = useQuery({
    queryKey: ["hmrc", "enrolments"],
    queryFn: getHmrcEnrolments,
    retry: false,
  });
  const enrolments = (enrolmentsQuery.data ?? []).filter(
    (item) => item.serviceType === "mtd_income_tax",
  );
  const enrolmentId =
    enrolments.find((item) => item.id === enrolmentChoice)?.id ??
    enrolments[0]?.id ??
    "";
  const enrolment = enrolments.find((item) => item.id === enrolmentId);
  const businessesQuery = useQuery({
    queryKey: ["hmrc", "businesses", enrolmentId],
    queryFn: () => getHmrcBusinesses(enrolmentId),
    enabled: Boolean(enrolmentId),
    retry: false,
  });
  const obligationsQuery = useHmrcObligations(taxYear, enrolmentId);
  const refreshMutation = useMutation({
    mutationFn: () => refreshHmrcEnrolment(enrolmentId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "businesses", enrolmentId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "obligations", enrolmentId],
        }),
        queryClient.invalidateQueries({ queryKey: ["hmrc", "enrolments"] }),
      ]);
      if (initialResumeSync)
        router.replace(
          `/hmrc/obligations?enrolmentId=${encodeURIComponent(enrolmentId)}${initialBusinessId ? `&businessId=${encodeURIComponent(initialBusinessId)}` : ""}`,
          { scroll: false },
        );
    },
  });
  useEffect(() => {
    if (initialResumeSync && enrolmentId && !resumed.current) {
      resumed.current = true;
      refreshMutation.mutate();
    }
  }, [initialResumeSync, enrolmentId, refreshMutation]);
  const reauthorisationRequired =
    refreshMutation.error instanceof ApiRequestError &&
    ["hmrc_reauthorization_required", "hmrc_account_not_connected"].includes(
      refreshMutation.error.code ?? "",
    );
  const returnTo = `/hmrc/obligations?enrolmentId=${encodeURIComponent(enrolmentId)}${businessChoice ? `&businessId=${encodeURIComponent(businessChoice)}` : ""}&resume=sync`;
  const businesses = businessesQuery.data ?? [];
  const managed = businesses.filter((business) => business.managed);
  const selectedBusiness = businesses.find(
    (business) => business.id === businessChoice,
  );
  const visible = selectedBusiness ? [selectedBusiness] : managed;
  const groups = (obligationsQuery.data ?? []).filter((group) =>
    visible.some(
      (business) =>
        business.businessId === group.businessId &&
        business.businessType === group.businessType,
    ),
  );
  const sortedGroups = groups
    .map((group) => ({
      ...group,
      obligations: filterAndSortObligations(group.obligations, filter),
    }))
    .filter((group) => group.obligations.length > 0);
  const years = Array.from({ length: 6 }, (_, index) => {
    const year = Number(getCurrentUkTaxYear().slice(0, 4)) - index;
    return `${year}-${String(year + 1).slice(-2)}`;
  });
  if (!years.includes(taxYear)) years.push(taxYear);

  return (
    <main className="min-h-full px-5 py-9 sm:px-8 lg:py-12">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-app-foreground text-[29px] font-medium tracking-tight">
              Income Tax returns
            </h1>
            <p className="text-muted-foreground mt-2">
              Saved from HMRC. Reporting periods and submission status.
            </p>
          </div>
          <Link href="/dashboard" className="text-primary underline">
            Back to dashboard
          </Link>
        </header>
        {enrolmentsQuery.isPending ? (
          <ObligationsLoadingState />
        ) : enrolmentsQuery.isError ? (
          <p role="alert">Could not load Income Tax enrolments.</p>
        ) : !enrolmentId ? (
          <p>No MTD Income Tax enrolment is configured.</p>
        ) : (
          <>
            <div className="bg-card flex flex-wrap gap-4 rounded-xl border p-5">
              {enrolments.length > 1 && (
                <label className="font-semibold">
                  Taxpayer
                  <select
                    aria-label="Taxpayer"
                    value={enrolmentId}
                    onChange={(event) => {
                      setEnrolmentChoice(event.target.value);
                      setBusinessChoice("");
                    }}
                    className="ml-2 rounded border p-2"
                  >
                    {enrolments.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.displayName}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="font-semibold">
                Tax year
                <select
                  aria-label="Tax year"
                  value={taxYear}
                  onChange={(event) => setTaxYear(event.target.value)}
                  className="ml-2 rounded border p-2"
                >
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-semibold">
                Business
                <select
                  aria-label="Business"
                  value={selectedBusiness?.id ?? ""}
                  onChange={(event) => setBusinessChoice(event.target.value)}
                  className="ml-2 rounded border p-2"
                >
                  <option value="">All managed businesses</option>
                  {managed.map((business) => (
                    <option key={business.id} value={business.id}>
                      {getBusinessDisplayName(
                        business.businessType,
                        business.tradingName,
                      )}{" "}
                      · {business.businessId}
                    </option>
                  ))}
                  {selectedBusiness && !selectedBusiness.managed && (
                    <option value={selectedBusiness.id}>
                      {getBusinessDisplayName(
                        selectedBusiness.businessType,
                        selectedBusiness.tradingName,
                      )}{" "}
                      (historical)
                    </option>
                  )}
                </select>
              </label>
              <label className="font-semibold">
                Show
                <select
                  aria-label="Filter returns"
                  value={filter}
                  onChange={(event) =>
                    setFilter(event.target.value as ObligationFilter)
                  }
                  className="ml-2 rounded border p-2"
                >
                  <option value="outstanding">Quarterly updates due</option>
                  <option value="all">All returns</option>
                  <option value="fulfilled">Submitted quarterly updates</option>
                </select>
              </label>
            </div>
            {!enrolment?.connected && (
              <p role="status">
                HMRC is not connected. Saved returns remain available.
              </p>
            )}
            {(!enrolment?.connected || reauthorisationRequired) && (
              <ConnectionForm
                enrolmentId={enrolmentId}
                expired={reauthorisationRequired}
                returnTo={returnTo}
              />
            )}
            {enrolment?.connected && (
              <Button
                type="button"
                variant="outline"
                disabled={refreshMutation.isPending}
                onClick={() => refreshMutation.mutate()}
              >
                {refreshMutation.isPending
                  ? "Refreshing…"
                  : "Refresh from HMRC"}
              </Button>
            )}
            {refreshMutation.error && !reauthorisationRequired && (
              <p role="alert" className="text-destructive">
                {refreshMutation.error.message}
              </p>
            )}
            {businessesQuery.isPending || obligationsQuery.isPending ? (
              <ObligationsLoadingState />
            ) : businessesQuery.isError || obligationsQuery.isError ? (
              <p role="alert">Could not load saved businesses or returns.</p>
            ) : sortedGroups.length === 0 ? (
              <p>No returns were found for this selection.</p>
            ) : (
              <div className="bg-card divide-y rounded-xl border">
                {sortedGroups.map((group) => {
                  const business = businesses.find(
                    (item) =>
                      item.businessId === group.businessId &&
                      item.businessType === group.businessType,
                  );
                  return (
                    <section
                      key={`${group.businessType}-${group.businessId}`}
                      className="p-5"
                    >
                      <h2 className="text-lg font-semibold">
                        {getBusinessDisplayName(
                          group.businessType,
                          business?.tradingName,
                        )}
                      </h2>
                      <p className="text-muted-foreground mt-1 text-sm">
                        {getBusinessDisplayName(group.businessType)} ·{" "}
                        {group.businessId}
                      </p>
                      {business && !business.managed && (
                        <p className="mt-2 text-sm">
                          Historical obligations for an unmanaged business.
                        </p>
                      )}
                      <ObligationsTable
                        obligations={group.obligations}
                        today={getUkDateString()}
                      />
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
