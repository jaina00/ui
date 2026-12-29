"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BriefcaseBusiness, Ellipsis, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api/client";
import {
  refreshHmrcEnrolment,
  setManagedBusinesses,
} from "@/features/hmrc-obligations/api";
import {
  formatUkLongDate,
  getCurrentUkTaxYear,
  getUkDateString,
  getTaxYearForDate,
} from "@/features/hmrc-obligations/model";
import type {
  HmrcBusiness,
  HmrcEnrolment,
  IncomeTaxObligation,
} from "@/features/hmrc-obligations/types";
import { BusinessCard, compareBusinesses } from "./business-card";
import { AttentionRequired } from "./attention-required";
import { BusinessSelection } from "./business-selection";
import { TaxServiceOnboarding } from "./tax-service-onboarding";
import {
  createMockIncomeTaxDashboardData,
  type MockScenario,
} from "../data/mock";
import {
  realIncomeTaxDashboardData,
  type IncomeTaxDashboardDataProvider,
} from "../data/provider";

function ReconnectForm({
  enrolmentId,
  initial = false,
  resume = "sync",
  disabled = false,
}: {
  enrolmentId: string;
  initial?: boolean;
  resume?: "discover" | "sync" | "manage";
  disabled?: boolean;
}) {
  if (disabled)
    return (
      <Button disabled>
        {initial ? "Connect to HMRC" : "Reconnect to HMRC"}
      </Button>
    );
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

function IncomeTaxService({
  enrolment,
  resumeAction,
  onResumeComplete,
  dataProvider,
}: {
  enrolment: HmrcEnrolment;
  resumeAction?: "discover" | "sync" | "manage";
  onResumeComplete?: () => void;
  dataProvider: IncomeTaxDashboardDataProvider;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [managing, setManaging] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState<string>();
  const resumed = useRef(false);
  const mockMode = dataProvider.mode === "mock";
  const referenceDate = dataProvider.referenceDate
    ? new Date(`${dataProvider.referenceDate}T12:00:00Z`)
    : undefined;
  const taxYear = getCurrentUkTaxYear(referenceDate);
  const today = dataProvider.referenceDate ?? getUkDateString();
  const businessesQuery = useQuery({
    queryKey: mockMode
      ? ["mock", "businesses", enrolment.id]
      : ["hmrc", "businesses", enrolment.id],
    queryFn: () => dataProvider.getBusinesses(enrolment.id),
    retry: false,
  });
  const obligationsQuery = useQuery({
    queryKey: mockMode
      ? ["mock", "obligations", enrolment.id]
      : ["hmrc", "obligations", enrolment.id, "all"],
    queryFn: () => dataProvider.getObligations(enrolment.id),
    retry: false,
  });
  const refreshMutation = useMutation({
    mutationFn: () =>
      mockMode
        ? Promise.reject(new Error("HMRC sync is unavailable in mock mode."))
        : refreshHmrcEnrolment(enrolment.id),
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
    if (!mockMode && resumeAction && !resumed.current) {
      resumed.current = true;
      refreshMutation.mutate();
    }
  }, [mockMode, resumeAction, refreshMutation]);
  const selectionMutation = useMutation({
    mutationFn: (ids: string[]) =>
      mockMode
        ? Promise.reject(
            new Error("Business changes are unavailable in mock mode."),
          )
        : setManagedBusinesses(enrolment.id, ids),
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
  const availableYears = [
    ...new Set(
      managed.flatMap((business) =>
        obligationsForBusiness(business, groups)
          .map((item) => getTaxYearForDate(item.period_end))
          .filter((year): year is string => year !== null),
      ),
    ),
  ].sort((a, b) => b.localeCompare(a));
  const activeYear =
    selectedYear && availableYears.includes(selectedYear)
      ? selectedYear
      : availableYears.includes(taxYear)
        ? taxYear
        : (availableYears[0] ?? null);
  const reauthorizationRequired =
    (refreshMutation.error instanceof ApiRequestError &&
      refreshMutation.error.code === "hmrc_reauthorization_required") ||
    (selectionMutation.error instanceof ApiRequestError &&
      selectionMutation.error.code === "hmrc_reauthorization_required") ||
    (selectionMutation.data?.status === "sync_failed" &&
      selectionMutation.data.error === "hmrc_reauthorization_required");
  const hmrcAccountNotConnected =
    (refreshMutation.error instanceof ApiRequestError &&
      refreshMutation.error.code === "hmrc_account_not_connected") ||
    (selectionMutation.error instanceof ApiRequestError &&
      selectionMutation.error.code === "hmrc_account_not_connected") ||
    (selectionMutation.data?.status === "sync_failed" &&
      selectionMutation.data.error === "hmrc_account_not_connected");
  const needsReauthorisation =
    reauthorizationRequired ||
    (!hmrcAccountNotConnected &&
      !enrolment.connected &&
      (businesses.length > 0 || enrolment.managementConfigured));
  const connectionUsable =
    enrolment.connected && !reauthorizationRequired && !hmrcAccountNotConnected;
  const initialDiscovery = resumeAction === "discover";
  const discoveryLoading =
    initialDiscovery && (refreshMutation.isIdle || refreshMutation.isPending);
  const discoveryFailed =
    initialDiscovery && refreshMutation.isError && !reauthorizationRequired;
  const selectingBusinesses =
    managing || (!enrolment.managementConfigured && businesses.length > 0);
  const showActionMenu =
    connectionUsable &&
    !selectingBusinesses &&
    !discoveryLoading &&
    !discoveryFailed &&
    !(refreshMutation.isPending && businesses.length === 0);
  const showConnectionAction = !connectionUsable && !businessesQuery.isPending;

  return (
    <section className="min-w-0">
      <div className="bg-app-subtle border-app-border flex flex-wrap items-center justify-between gap-3 rounded-xl border px-6 py-4 sm:px-8 sm:py-5">
        <div className="min-w-0">
          <h2 className="text-app-secondary text-xs">Taxpayer</h2>
          <p className="text-app-foreground mt-1 text-xl font-medium tracking-tight">
            {enrolment.displayName}
          </p>
        </div>
        {(showActionMenu || showConnectionAction) && (
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {showActionMenu ? (
              <div className="relative">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="border-app-border text-app-foreground hover:bg-app-selected hover:text-app-accent bg-card"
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
                      disabled={mockMode || refreshMutation.isPending}
                      onClick={() => {
                        setMenuOpen(false);
                        if (!mockMode) refreshMutation.mutate();
                      }}
                    >
                      <RefreshCw aria-hidden="true" className="size-4" />
                      Sync with HMRC
                    </button>
                    {businesses.length > 0 && (
                      <button
                        type="button"
                        role="menuitem"
                        className="hover:bg-muted focus-visible:bg-muted focus-visible:outline-ring flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm"
                        disabled={mockMode}
                        onClick={() => {
                          setMenuOpen(false);
                          if (!mockMode) setManaging(true);
                        }}
                      >
                        <BriefcaseBusiness
                          aria-hidden="true"
                          className="size-4"
                        />
                        Manage businesses
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : showConnectionAction ? (
              <div className="flex flex-wrap items-center gap-3">
                {needsReauthorisation && (
                  <p
                    role="alert"
                    className="text-app-secondary max-w-48 text-xs leading-5"
                  >
                    HMRC access needs to be renewed. Your saved data remains
                    available.
                  </p>
                )}
                <ReconnectForm
                  enrolmentId={enrolment.id}
                  disabled={mockMode}
                  initial={!needsReauthorisation}
                  resume={
                    initialDiscovery
                      ? "discover"
                      : managing ||
                          selectionMutation.data?.status === "sync_failed"
                        ? "manage"
                        : "sync"
                  }
                />
              </div>
            ) : null}
          </div>
        )}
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
      {enrolment.managementConfigured &&
        enrolment.obligationSyncStatus !== "succeeded" && (
          <p role="alert" className="mt-5 rounded-lg border p-4">
            {enrolment.obligationSyncStatus === "failed"
              ? "Could not synchronise returns. Your selection was saved; refresh to retry."
              : "Returns synchronisation is pending. Refresh to retry."}
          </p>
        )}
      {selectionMutation.error && (
        <p role="alert" className="text-destructive mt-4">
          {selectionMutation.error.message}
        </p>
      )}
      {selectionMutation.data?.status === "sync_failed" && (
        <p role="alert" className="text-destructive mt-4">
          Your selection was saved, but returns could not be synchronised.
          Refresh to retry.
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
      ) : !connectionUsable && managed.length === 0 ? (
        <p className="mt-6">
          {needsReauthorisation
            ? "Your saved businesses remain available. Reconnect to HMRC to continue."
            : "Connect to HMRC to verify your registered Income Tax businesses."}
        </p>
      ) : selectingBusinesses ? (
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
          {obligationsQuery.isError && (
            <p role="alert" className="text-destructive mt-6">
              Could not load saved reporting data. Try refreshing.
            </p>
          )}
          <AttentionRequired
            businesses={managed}
            groups={groups}
            enrolmentId={enrolment.id}
            today={today}
            interactive={!mockMode}
          />
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-brand-navy text-xl font-semibold">
              Managed businesses
            </h3>
            {availableYears.length === 1 ? (
              <span className="text-muted-foreground text-sm">
                Tax year {activeYear?.replace("-", "–")}
              </span>
            ) : availableYears.length > 1 ? (
              <label className="text-muted-foreground flex items-center gap-2 text-sm font-semibold">
                Tax year{" "}
                <select
                  aria-label="Tax year"
                  className="bg-card text-foreground rounded-md border px-3 py-1.5"
                  value={activeYear ?? ""}
                  onChange={(event) => setSelectedYear(event.target.value)}
                >
                  {availableYears.map((year) => (
                    <option key={year} value={year}>
                      {year.replace("-", "–")}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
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
                  taxYear={activeYear}
                  href={`/hmrc/obligations?enrolmentId=${encodeURIComponent(enrolment.id)}&businessId=${encodeURIComponent(business.id)}${activeYear ? `&taxYear=${encodeURIComponent(activeYear)}` : ""}`}
                  interactive={!mockMode}
                />
              ))}
            </div>
          )}
          {unmanaged.length > 0 && (
            <section className="mt-8">
              <h3 className="text-brand-navy text-xl font-semibold">
                Other HMRC businesses
              </h3>
              <p className="text-muted-foreground mt-2 text-sm">
                Businesses registered with HMRC that you are not currently
                managing through RealBalance.
              </p>
              <div className="mt-4 grid gap-3">
                {unmanaged.map((business) => (
                  <BusinessCard
                    key={business.id}
                    business={business}
                    managed={false}
                    onSetUp={() => setManaging(true)}
                    interactive={!mockMode}
                  />
                ))}
              </div>
            </section>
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
  mockScenario,
}: {
  initialCallbackStatus?: "connected" | "failed";
  initialEnrolmentId?: string;
  initialResume?: "discover" | "sync" | "manage";
  mockScenario?: MockScenario;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const dataProvider = useState(() =>
    mockScenario
      ? createMockIncomeTaxDashboardData(mockScenario)
      : realIncomeTaxDashboardData,
  )[0];
  const enrolmentsQuery = useQuery({
    queryKey:
      dataProvider.mode === "mock"
        ? ["mock", "enrolments"]
        : ["hmrc", "enrolments"],
    queryFn: dataProvider.getEnrolments,
    retry: false,
  });
  const [localDiscoveryId, setLocalDiscoveryId] = useState<string>();

  async function connected(id: string) {
    setLocalDiscoveryId(id);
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
  if (enrolments.length === 0)
    return <TaxServiceOnboarding onConnected={(id) => void connected(id)} />;

  return (
    <main className="min-h-full px-5 py-9 sm:px-8 lg:py-12">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <h1 className="text-app-foreground text-[29px] font-medium tracking-tight">
            MTD for Income Tax
          </h1>
        </header>
        {dataProvider.mode === "mock" && (
          <p className="text-muted-foreground text-xs" role="status">
            Development preview · {mockScenario} scenario ·{" "}
            {formatUkLongDate(dataProvider.referenceDate ?? "")}
          </p>
        )}
        {initialCallbackStatus === "failed" && dataProvider.mode === "real" && (
          <p role="alert">
            HMRC authorisation was not completed. Complete it to continue.
          </p>
        )}
        {enrolments.map((enrolment) => (
          <IncomeTaxService
            key={enrolment.id}
            enrolment={enrolment}
            dataProvider={dataProvider}
            resumeAction={
              dataProvider.mode === "real" &&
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
