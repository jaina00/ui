"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  Ellipsis,
  ListTodo,
  RefreshCw,
} from "lucide-react";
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
  getCurrentUkTaxYear,
  getUkDateString,
  isOverdue,
} from "@/features/hmrc-obligations/model";
import type {
  HmrcBusiness,
  HmrcEnrolment,
  IncomeTaxObligation,
} from "@/features/hmrc-obligations/types";
import { BusinessCard, businessDisplayName } from "./business-card";
import { BusinessSelection } from "./business-selection";
import { TaxServiceOnboarding } from "./tax-service-onboarding";

function ReconnectForm({
  enrolmentId,
  initial = false,
  resume = "sync",
}: {
  enrolmentId: string;
  initial?: boolean;
  resume?: "discover" | "sync" | "manage";
}) {
  return (
    <form action="/api/hmrc/oauth/start" method="post">
      <input type="hidden" name="enrolment_id" value={enrolmentId} />
      <input
        type="hidden"
        name="return_to"
        value={`/dashboard?hmrc=connected&enrolmentId=${encodeURIComponent(enrolmentId)}&resume=${resume}`}
      />
      <Button type="submit">
        {initial ? "Connect to HMRC" : "Reconnect to HMRC"}
      </Button>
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

const businessTypeOrder: Record<HmrcBusiness["businessType"], number> = {
  "uk-property": 0,
  "foreign-property": 1,
  "self-employment": 2,
  "property-unspecified": 3,
};

function compareBusinesses(left: HmrcBusiness, right: HmrcBusiness): number {
  return (
    businessTypeOrder[left.businessType] -
      businessTypeOrder[right.businessType] ||
    businessDisplayName(left).localeCompare(
      businessDisplayName(right),
      "en-GB",
      {
        sensitivity: "base",
      },
    ) ||
    left.businessId.localeCompare(right.businessId, "en-GB")
  );
}

function IncomeTaxService({
  enrolment,
  resumeAction,
  onResumeComplete,
}: {
  enrolment: HmrcEnrolment;
  resumeAction?: "discover" | "sync" | "manage";
  onResumeComplete?: () => void;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [managing, setManaging] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const resumed = useRef(false);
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
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["hmrc", "enrolments"] }),
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "businesses", enrolment.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "obligations", enrolment.id],
        }),
      ]);
      if (resumeAction === "manage") setManaging(true);
      if (resumeAction) {
        onResumeComplete?.();
        router.replace("/dashboard", { scroll: false });
      }
    },
  });
  useEffect(() => {
    if (resumeAction && !resumed.current) {
      resumed.current = true;
      refreshMutation.mutate();
    }
  }, [resumeAction, refreshMutation]);
  const selectionMutation = useMutation({
    mutationFn: (ids: string[]) => setManagedBusinesses(enrolment.id, ids),
    onSuccess: async (result) => {
      setManaging(
        result.status === "sync_failed" &&
          result.error === "hmrc_reauthorization_required",
      );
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
  const managed = businesses
    .filter((business) => business.managed)
    .sort(compareBusinesses);
  const unmanaged = businesses
    .filter((business) => !business.managed)
    .sort(compareBusinesses);
  const groups = obligationsQuery.data ?? [];
  const managedObligations = managed.flatMap((business) =>
    obligationsForBusiness(business, groups),
  );
  const open = managedObligations.filter((item) => item.status === "open");
  const submitted = managedObligations.filter(
    (item) => item.status === "fulfilled",
  );
  const overdueCount = open.filter((item) => isOverdue(item, today)).length;
  const statistics = [
    {
      label: "Managed businesses",
      value: String(managed.length),
      icon: BriefcaseBusiness,
      tone: "navy",
    },
    {
      label: "Open obligations",
      value: String(open.length),
      icon: ListTodo,
      tone: open.length > 0 ? "teal" : "navy",
    },
    {
      label: "Overdue obligations",
      value: String(overdueCount),
      icon: Clock3,
      tone: overdueCount > 0 ? "error" : "navy",
    },
    {
      label: "Submitted obligations",
      value: String(submitted.length),
      icon: CheckCircle2,
      tone: submitted.length > 0 ? "success" : "navy",
    },
  ] as const;
  const reauthorizationRequired =
    (refreshMutation.error instanceof ApiRequestError &&
      ["hmrc_reauthorization_required", "hmrc_account_not_connected"].includes(
        refreshMutation.error.code ?? "",
      )) ||
    (selectionMutation.error instanceof ApiRequestError &&
      ["hmrc_reauthorization_required", "hmrc_account_not_connected"].includes(
        selectionMutation.error.code ?? "",
      )) ||
    (selectionMutation.data?.status === "sync_failed" &&
      selectionMutation.data.error === "hmrc_reauthorization_required");
  const needsReauthorisation =
    reauthorizationRequired ||
    (!enrolment.connected &&
      (businesses.length > 0 || enrolment.managementConfigured));
  const initialDiscovery = resumeAction === "discover";
  const discoveryLoading =
    initialDiscovery && (refreshMutation.isIdle || refreshMutation.isPending);
  const discoveryFailed =
    initialDiscovery && refreshMutation.isError && !reauthorizationRequired;

  return (
    <section className="bg-card overflow-visible rounded-2xl border p-6 sm:p-8">
      <div className="bg-brand-navy -mx-6 -mt-6 flex flex-wrap items-start justify-between gap-5 rounded-t-2xl px-6 py-6 text-white sm:-mx-8 sm:-mt-8 sm:px-8">
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-white/80">
            Making Tax Digital for Income Tax
          </h2>
          <p className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            {enrolment.displayName}
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm">
            <span
              aria-hidden="true"
              className={`size-2.5 rounded-full ${enrolment.connected && !reauthorizationRequired ? "bg-success" : "bg-warning"}`}
            />
            HMRC connection:{" "}
            {enrolment.connected && !reauthorizationRequired
              ? "Connected"
              : "Reconnection required"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {enrolment.connected && !reauthorizationRequired ? (
            <div className="relative">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="border-white/30 bg-transparent text-white hover:border-white hover:bg-white/10 hover:text-white"
                aria-label="Income Tax actions"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <Ellipsis aria-hidden="true" className="size-5" />
              </Button>
              {menuOpen && (
                <div
                  role="menu"
                  className="bg-card text-foreground absolute right-0 z-10 mt-2 min-w-48 rounded-lg border p-1 shadow-sm"
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="hover:bg-muted focus-visible:bg-muted focus-visible:outline-ring flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm"
                    disabled={refreshMutation.isPending}
                    onClick={() => {
                      setMenuOpen(false);
                      refreshMutation.mutate();
                    }}
                  >
                    <RefreshCw aria-hidden="true" className="size-4" />
                    Sync with HMRC
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="hover:bg-muted focus-visible:bg-muted focus-visible:outline-ring flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm"
                    onClick={() => {
                      setMenuOpen(false);
                      setManaging(true);
                    }}
                  >
                    <BriefcaseBusiness aria-hidden="true" className="size-4" />
                    Manage businesses
                  </button>
                </div>
              )}
            </div>
          ) : (
            <ReconnectForm
              enrolmentId={enrolment.id}
              initial={businesses.length === 0}
              resume={
                initialDiscovery
                  ? "discover"
                  : managing || selectionMutation.data?.status === "sync_failed"
                    ? "manage"
                    : "sync"
              }
            />
          )}
        </div>
      </div>

      {discoveryLoading && (
        <div role="status" className="mt-8 rounded-lg border p-6">
          <h3 className="text-xl font-semibold">
            We&apos;re getting things ready
          </h3>
          <p className="mt-2">
            We&apos;re retrieving your registered businesses from HMRC. This may
            take a few moments.
          </p>
        </div>
      )}
      {discoveryFailed && (
        <div role="alert" className="mt-8 rounded-lg border p-6">
          <p>{refreshMutation.error.message}</p>
          <Button
            type="button"
            className="mt-3"
            disabled={refreshMutation.isPending}
            onClick={() => refreshMutation.mutate()}
          >
            Try again
          </Button>
        </div>
      )}
      {refreshMutation.isPending && !initialDiscovery && (
        <p role="status" className="mt-5">
          Syncing with HMRC…
        </p>
      )}
      {refreshMutation.isSuccess && !initialDiscovery && (
        <p role="status" className="mt-5">
          Synced with HMRC.
        </p>
      )}

      {refreshMutation.error &&
        !reauthorizationRequired &&
        !initialDiscovery && (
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
      {discoveryLoading ||
      discoveryFailed ||
      (initialDiscovery &&
        reauthorizationRequired &&
        businesses.length === 0) ? null : businessesQuery.isPending ? (
        <p role="status" className="mt-6">
          Loading businesses…
        </p>
      ) : businessesQuery.isError ? (
        <p role="alert" className="text-destructive mt-6">
          Could not load HMRC businesses. Try refreshing.
        </p>
      ) : !enrolment.connected && managed.length === 0 ? (
        <p className="mt-6">
          Connect to HMRC to verify your registered Income Tax businesses. Any
          saved businesses remain available after reconnection.
        </p>
      ) : managing ||
        (!enrolment.managementConfigured && businesses.length > 0) ? (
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
      ) : businesses.length === 0 ? (
        <p className="mt-6">
          No businesses found. Refresh from HMRC to verify your registered
          businesses.
        </p>
      ) : !enrolment.managementConfigured ? (
        <p className="mt-6">
          Connect to HMRC or retry discovery to choose your businesses.
        </p>
      ) : (
        <>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {statistics.map(({ label, value, icon: Icon, tone }) => (
              <div key={label} className="bg-background rounded-xl p-4">
                <span
                  className={`flex size-9 items-center justify-center rounded-lg ${tone === "warning" ? "bg-warning/10 text-warning" : tone === "success" ? "bg-success/10 text-success" : tone === "teal" ? "bg-brand-teal/10 text-primary" : "bg-brand-navy/10 text-brand-navy"}`}
                >
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <p className="text-muted-foreground mt-3 text-sm">{label}</p>
                <p className="text-brand-navy mt-1 text-2xl font-semibold tabular-nums">
                  {value}
                </p>
              </div>
            ))}
          </div>
          <h3 className="text-brand-navy mt-8 text-xl font-semibold">
            Managed businesses
          </h3>
          {managed.length === 0 ? (
            <p className="mt-3">No businesses are managed yet.</p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {managed.map((business) => (
                <BusinessCard
                  key={business.id}
                  business={business}
                  managed
                  obligations={obligationsForBusiness(business, groups)}
                  today={today}
                  href={`/hmrc/obligations?enrolmentId=${encodeURIComponent(enrolment.id)}&businessId=${encodeURIComponent(business.id)}`}
                />
              ))}
            </div>
          )}
          <h3 className="text-brand-navy mt-8 text-xl font-semibold">
            Other HMRC businesses
          </h3>
          <p className="text-muted-foreground mt-2 text-sm">
            These businesses are registered with HMRC but are not currently
            managed through RealBalance.
          </p>
          {unmanaged.length === 0 ? (
            <p className="mt-3">No other businesses were returned by HMRC.</p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {unmanaged.map((business) => (
                <BusinessCard
                  key={business.id}
                  business={business}
                  managed={false}
                  onSetUp={() => setManaging(true)}
                />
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
  initialEnrolmentId,
  initialResume,
}: {
  initialCallbackStatus?: "connected" | "failed";
  initialEnrolmentId?: string;
  initialResume?: "discover" | "sync" | "manage";
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const enrolmentsQuery = useHmrcEnrolments();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [localDiscoveryId, setLocalDiscoveryId] = useState<string>();

  async function connected(id: string) {
    setLocalDiscoveryId(id);
    setShowOnboarding(false);
    router.push(
      `/dashboard?hmrc=connected&enrolmentId=${encodeURIComponent(id)}&resume=discover`,
    );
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
    return <TaxServiceOnboarding onConnected={(id) => void connected(id)} />;

  return (
    <main className="min-h-dvh px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-brand-navy text-3xl font-semibold tracking-tight">
            Income Tax dashboard
          </h1>
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowOnboarding(true)}
          >
            Add Income Tax taxpayer
          </Button>
        </header>
        {initialCallbackStatus === "connected" &&
          initialResume !== "discover" && (
            <p role="status">HMRC connected successfully.</p>
          )}
        {initialCallbackStatus === "failed" && (
          <p role="alert">
            HMRC authorisation was not completed. Reconnect to continue.
          </p>
        )}
        {enrolments.map((enrolment) => (
          <IncomeTaxService
            key={enrolment.id}
            enrolment={enrolment}
            resumeAction={
              enrolment.id === (initialEnrolmentId ?? localDiscoveryId)
                ? (initialResume ?? "discover")
                : undefined
            }
            onResumeComplete={() => setLocalDiscoveryId(undefined)}
          />
        ))}
      </div>
    </main>
  );
}
