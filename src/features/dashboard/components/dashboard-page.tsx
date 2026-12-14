"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api/client";
import {
  getHmrcBusinesses,
  refreshHmrcEnrolment,
  setManagedBusinesses,
} from "@/features/hmrc-obligations/api";
import { useHmrcEnrolments } from "@/features/hmrc-obligations/hooks/use-hmrc-enrolments";
import { useHmrcObligations } from "@/features/hmrc-obligations/hooks/use-hmrc-obligations";
import {
  formatUkDate,
  getBusinessDisplayName,
  getCurrentUkTaxYear,
  getUkDateString,
  isOverdue,
} from "@/features/hmrc-obligations/model";
import type {
  HmrcBusiness,
  HmrcEnrolment,
  IncomeTaxObligation,
} from "@/features/hmrc-obligations/types";
import { BusinessSelection } from "./business-selection";
import { TaxServiceOnboarding } from "./tax-service-onboarding";

function ReconnectForm({ enrolmentId }: { enrolmentId: string }) {
  return (
    <form action="/api/hmrc/oauth/start" method="post">
      <input type="hidden" name="enrolment_id" value={enrolmentId} />
      <Button type="submit">Reconnect to HMRC</Button>
    </form>
  );
}

function obligationsForBusiness(
  business: HmrcBusiness,
  groups: {
    businessId: string;
    businessType: string;
    obligations: IncomeTaxObligation[];
  }[],
) {
  return (
    groups.find(
      (group) =>
        group.businessId === business.businessId &&
        group.businessType === business.businessType,
    )?.obligations ?? []
  );
}

function IncomeTaxService({ enrolment }: { enrolment: HmrcEnrolment }) {
  const queryClient = useQueryClient();
  const [managing, setManaging] = useState(false);
  const taxYear = getCurrentUkTaxYear();
  const today = getUkDateString();
  const businessesQuery = useQuery({
    queryKey: ["hmrc", "businesses", enrolment.id],
    queryFn: () => getHmrcBusinesses(enrolment.id),
    retry: false,
  });
  const obligationsQuery = useHmrcObligations(taxYear, enrolment.id);
  const refreshMutation = useMutation({
    mutationFn: () => refreshHmrcEnrolment(enrolment.id),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["hmrc", "enrolments"] }),
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "businesses", enrolment.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "obligations", enrolment.id],
        }),
      ]);
    },
  });
  const selectionMutation = useMutation({
    mutationFn: (ids: string[]) => setManagedBusinesses(enrolment.id, ids),
    onSuccess: async () => {
      setManaging(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["hmrc", "enrolments"] }),
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "businesses", enrolment.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "obligations", enrolment.id],
        }),
      ]);
    },
  });
  const businesses = businessesQuery.data ?? [];
  const managed = businesses.filter((business) => business.managed);
  const unmanaged = businesses.filter((business) => !business.managed);
  const groups = obligationsQuery.data ?? [];
  const managedObligations = managed.flatMap((business) =>
    obligationsForBusiness(business, groups),
  );
  const open = managedObligations.filter((item) => item.status === "open");
  const submitted = managedObligations.filter(
    (item) => item.status === "fulfilled",
  );
  const reauthorizationRequired =
    refreshMutation.error instanceof ApiRequestError &&
    ["hmrc_reauthorization_required", "hmrc_account_not_connected"].includes(
      refreshMutation.error.code ?? "",
    );

  return (
    <section className="bg-card rounded-2xl border p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">
            Making Tax Digital for Income Tax
          </h2>
          <p className="text-muted-foreground mt-1">{enrolment.displayName}</p>
          <p className="mt-2 text-sm">
            HMRC:{" "}
            {enrolment.connected && !reauthorizationRequired
              ? "Connected"
              : "Reconnection required"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {enrolment.connected && !reauthorizationRequired ? (
            <Button
              type="button"
              variant="outline"
              disabled={refreshMutation.isPending}
              onClick={() => refreshMutation.mutate()}
            >
              {refreshMutation.isPending ? "Refreshing…" : "Refresh from HMRC"}
            </Button>
          ) : (
            <ReconnectForm enrolmentId={enrolment.id} />
          )}
          {enrolment.managementConfigured && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setManaging(true)}
            >
              Manage businesses
            </Button>
          )}
        </div>
      </div>

      {enrolment.legacyBusinessTypes.length > 0 && (
        <p role="status" className="mt-5 rounded-lg border p-4">
          Your previous {enrolment.legacyBusinessTypes.join(", ")} configuration
          has no discovered business yet. Review and confirm individual
          businesses when HMRC returns them.
        </p>
      )}
      {enrolment.businessDiscoveryStatus === "failed" && (
        <p role="alert" className="text-destructive mt-5">
          Business discovery failed. Refresh from HMRC to try again.
        </p>
      )}
      {refreshMutation.error && !reauthorizationRequired && (
        <p role="alert" className="text-destructive mt-5">
          {refreshMutation.error.message}
        </p>
      )}
      {reauthorizationRequired && (
        <p role="alert" className="text-destructive mt-5">
          Reconnect to HMRC to continue. Your business selection is saved.
        </p>
      )}
      {enrolment.managementConfigured &&
        enrolment.obligationSyncStatus !== "succeeded" && (
          <p role="alert" className="mt-5 rounded-lg border p-4">
            {enrolment.obligationSyncStatus === "failed"
              ? "Reporting deadline synchronisation failed. Your selection was saved; refresh to retry."
              : "Reporting deadline synchronisation is pending. Refresh to retry."}
          </p>
        )}
      {selectionMutation.error && (
        <p role="alert" className="text-destructive mt-4">
          {selectionMutation.error.message}
        </p>
      )}
      {selectionMutation.data?.status === "sync_failed" && (
        <p role="alert" className="text-destructive mt-4">
          Your selection was saved, but reporting deadlines could not be
          synchronised. Refresh to retry.
        </p>
      )}
      {businessesQuery.isPending ? (
        <p role="status" className="mt-6">
          Loading businesses…
        </p>
      ) : businessesQuery.isError ? (
        <p role="alert" className="text-destructive mt-6">
          Could not load HMRC businesses. Try refreshing.
        </p>
      ) : managing ||
        (enrolment.businessDiscoveryStatus === "succeeded" &&
          !enrolment.managementConfigured &&
          businesses.length > 0) ? (
        <div className="mt-6">
          <BusinessSelection
            businesses={businesses}
            onConfirm={(ids) => selectionMutation.mutate(ids)}
            onCancel={
              enrolment.managementConfigured
                ? () => setManaging(false)
                : undefined
            }
          />
        </div>
      ) : enrolment.businessDiscoveryStatus === "succeeded" &&
        businesses.length === 0 ? (
        <p className="mt-6">
          HMRC returned no registered Income Tax businesses. You can refresh
          later.
        </p>
      ) : !enrolment.managementConfigured ? (
        <p className="mt-6">
          Connect to HMRC or retry discovery to choose your businesses.
        </p>
      ) : (
        <>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Tax year", taxYear],
              ["Managed businesses", String(managed.length)],
              ["Open obligations", String(open.length)],
              [
                "Overdue obligations",
                String(open.filter((item) => isOverdue(item, today)).length),
              ],
              ["Submitted obligations", String(submitted.length)],
            ].map(([label, value]) => (
              <div key={label} className="bg-muted/50 rounded-lg p-4">
                <p className="text-muted-foreground text-sm">{label}</p>
                <p className="mt-2 text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <h3 className="mt-8 text-xl font-semibold">Managed businesses</h3>
          {managed.length === 0 ? (
            <p className="mt-3">No businesses are managed yet.</p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {managed.map((business) => {
                const items = obligationsForBusiness(business, groups);
                const next = items
                  .filter(
                    (item) => item.status === "open" && item.due_date >= today,
                  )
                  .sort((left, right) =>
                    left.due_date.localeCompare(right.due_date),
                  )[0];
                return (
                  <article key={business.id} className="rounded-xl border p-5">
                    <h4 className="font-semibold">
                      {getBusinessDisplayName(
                        business.businessType,
                        business.tradingName,
                      )}
                    </h4>
                    <p className="text-muted-foreground mt-1 text-sm">
                      {getBusinessDisplayName(business.businessType)} ·{" "}
                      {business.businessId}
                    </p>
                    <p className="mt-3">
                      Next deadline:{" "}
                      {next ? formatUkDate(next.due_date) : "None"}
                    </p>
                    <p className="mt-1 text-sm">
                      {items.filter((item) => item.status === "open").length}{" "}
                      open ·{" "}
                      {
                        items.filter((item) => item.status === "fulfilled")
                          .length
                      }{" "}
                      submitted
                    </p>
                    <Link
                      className="text-primary mt-3 inline-block underline"
                      href={`/hmrc/obligations?enrolmentId=${encodeURIComponent(enrolment.id)}&businessId=${encodeURIComponent(business.id)}`}
                    >
                      View reporting deadlines
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
          <h3 className="mt-8 text-xl font-semibold">Other HMRC businesses</h3>
          <p className="text-muted-foreground mt-2 text-sm">
            These businesses are registered with HMRC but are not currently
            managed through RealBalance.
          </p>
          {unmanaged.length === 0 ? (
            <p className="mt-3">No other businesses were returned by HMRC.</p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {unmanaged.map((business) => (
                <article key={business.id} className="rounded-xl border p-5">
                  <h4 className="font-semibold">
                    {getBusinessDisplayName(
                      business.businessType,
                      business.tradingName,
                    )}
                  </h4>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {getBusinessDisplayName(business.businessType)} ·{" "}
                    {business.businessId}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-4"
                    onClick={() => setManaging(true)}
                  >
                    Set up
                  </Button>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function DashboardPage({
  initialCallbackStatus,
}: {
  initialCallbackStatus?: "connected" | "failed";
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const enrolmentsQuery = useHmrcEnrolments();
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    if (initialCallbackStatus) router.replace("/dashboard", { scroll: false });
  }, [initialCallbackStatus, router]);

  async function connected() {
    setShowOnboarding(false);
    await queryClient.invalidateQueries({ queryKey: ["hmrc", "enrolments"] });
  }

  if (enrolmentsQuery.isPending)
    return (
      <main role="status" className="p-8">
        Loading your tax services…
      </main>
    );
  if (enrolmentsQuery.isError)
    return (
      <main role="alert" className="p-8">
        Unable to load tax services.{" "}
        <Button onClick={() => void enrolmentsQuery.refetch()}>
          Try again
        </Button>
      </main>
    );
  const enrolments = (enrolmentsQuery.data ?? []).filter(
    (enrolment) => enrolment.serviceType === "mtd_income_tax",
  );
  if (showOnboarding || enrolments.length === 0)
    return <TaxServiceOnboarding onConnected={() => void connected()} />;

  return (
    <main className="bg-muted/30 min-h-dvh px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold">Income Tax dashboard</h1>
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowOnboarding(true)}
          >
            Add Income Tax taxpayer
          </Button>
        </header>
        {initialCallbackStatus === "connected" && (
          <p role="status">
            HMRC connected successfully. Choose which businesses to manage.
          </p>
        )}
        {initialCallbackStatus === "failed" && (
          <p role="alert">
            HMRC authorisation was not completed. Reconnect to continue.
          </p>
        )}
        {enrolments.map((enrolment) => (
          <IncomeTaxService key={enrolment.id} enrolment={enrolment} />
        ))}
      </div>
    </main>
  );
}
