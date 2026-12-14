"use client";

import {
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  CircleUserRound,
  Landmark,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { refreshHmrcEnrolment } from "@/features/hmrc-obligations/api";
import { useHmrcEnrolments } from "@/features/hmrc-obligations/hooks/use-hmrc-enrolments";
import { useHmrcObligations } from "@/features/hmrc-obligations/hooks/use-hmrc-obligations";
import {
  getCurrentUkTaxYear,
  getUkDateString,
  isOverdue,
} from "@/features/hmrc-obligations/model";
import type {
  BusinessObligations,
  HmrcEnrolment,
} from "@/features/hmrc-obligations/types";
import { TaxServiceOnboarding } from "./tax-service-onboarding";

type CallbackStatus = "connected" | "failed" | "no_matching_businesses";

function ConnectForm({
  enrolmentId,
  reconnect = false,
}: {
  enrolmentId: string;
  reconnect?: boolean;
}) {
  return (
    <form action="/api/hmrc/oauth/start" method="post">
      <input type="hidden" name="enrolment_id" value={enrolmentId} />
      <Button type="submit" variant={reconnect ? "outline" : "default"}>
        {reconnect ? "Reconnect to HMRC" : "Connect to HMRC"}
        <ChevronRight aria-hidden="true" className="size-4" />
      </Button>
    </form>
  );
}

function countObligations(groups: BusinessObligations[]) {
  const obligations = groups
    .filter(({ businessType }) => businessType === "uk-property")
    .flatMap(({ obligations: items }) => items);
  return {
    due: obligations.filter(
      (obligation) =>
        obligation.status === "open" &&
        !isOverdue(obligation, getUkDateString()),
    ).length,
    overdue: obligations.filter((obligation) =>
      isOverdue(obligation, getUkDateString()),
    ).length,
    submitted: obligations.filter(({ status }) => status === "fulfilled")
      .length,
  };
}

function hasUkPropertyObligations(groups: BusinessObligations[]) {
  return groups.some(
    ({ businessType, obligations }) =>
      businessType === "uk-property" && obligations.length > 0,
  );
}

function TaxServiceCard({ enrolment }: { enrolment: HmrcEnrolment }) {
  const taxYear = getCurrentUkTaxYear();
  const queryClient = useQueryClient();
  const obligationsQuery = useHmrcObligations(
    taxYear,
    enrolment.id,
    "uk-property",
  );
  const refreshMutation = useMutation({
    mutationFn: () => refreshHmrcEnrolment(enrolment.id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "businesses", enrolment.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["hmrc", "obligations", enrolment.id],
        }),
      ]);
    },
  });
  const needsReauthorization =
    refreshMutation.error instanceof ApiRequestError &&
    refreshMutation.error.code === "hmrc_reauthorization_required";
  const connectionMissing =
    refreshMutation.error instanceof ApiRequestError &&
    refreshMutation.error.code === "hmrc_account_not_connected";
  const counts =
    obligationsQuery.data && hasUkPropertyObligations(obligationsQuery.data)
      ? countObligations(obligationsQuery.data)
      : undefined;

  return (
    <article className="bg-card rounded-2xl border p-5 sm:p-8">
      <div className="flex items-center justify-between gap-4 border-b pb-5 sm:pb-7">
        <div className="flex min-w-0 items-center gap-4">
          <Landmark aria-hidden="true" className="size-8 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xl font-semibold sm:text-2xl">
              MTD for Landlords
            </h3>
            <p className="text-muted-foreground mt-1 text-base sm:text-lg">
              {enrolment.displayName}
            </p>
          </div>
        </div>
        <span
          className={
            enrolment.connected && !needsReauthorization
              ? "shrink-0 rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-800"
              : "bg-muted text-muted-foreground shrink-0 rounded-full px-3 py-1 text-sm font-medium"
          }
        >
          {needsReauthorization
            ? "Reauthorisation required"
            : enrolment.connected
              ? "Connected"
              : "Not connected"}
        </span>
      </div>

      <div className="mt-5 space-y-5">
        {obligationsQuery.isPending ? (
          <p role="status" className="text-muted-foreground">
            Loading reporting deadlines…
          </p>
        ) : counts ? (
          <dl className="grid gap-3 sm:grid-cols-3">
            <div className="bg-muted/50 rounded-xl p-4">
              <dt className="text-muted-foreground text-sm">Updates due</dt>
              <dd className="mt-1 text-2xl font-semibold">{counts.due}</dd>
            </div>
            <div className="bg-muted/50 rounded-xl p-4">
              <dt className="text-muted-foreground text-sm">Overdue updates</dt>
              <dd className="mt-1 text-2xl font-semibold">{counts.overdue}</dd>
            </div>
            <div className="bg-muted/50 rounded-xl p-4">
              <dt className="text-muted-foreground text-sm">
                Submitted updates
              </dt>
              <dd className="mt-1 text-2xl font-semibold">
                {counts.submitted}
              </dd>
            </div>
          </dl>
        ) : obligationsQuery.isError ? (
          <p role="alert" className="text-destructive text-sm">
            {obligationsQuery.error.message}
          </p>
        ) : obligationsQuery.data ? (
          <p className="text-muted-foreground text-sm">
            No UK property reporting deadlines are saved yet.
          </p>
        ) : null}

        {refreshMutation.error &&
          !needsReauthorization &&
          !connectionMissing && (
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p role="alert" className="text-destructive text-sm">
                {refreshMutation.error.message ||
                  "We couldn't refresh reporting deadlines from HMRC."}
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={refreshMutation.isPending || !enrolment.connected}
                onClick={() => refreshMutation.mutate()}
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                Refresh from HMRC
              </Button>
            </div>
          )}

        {(needsReauthorization || connectionMissing) && (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted-foreground text-sm">
              {needsReauthorization
                ? "HMRC authorisation needs renewing before reporting deadlines can be refreshed."
                : "This HMRC connection is no longer available. Connect again to refresh reporting deadlines."}
            </p>
            <ConnectForm
              enrolmentId={enrolment.id}
              reconnect={needsReauthorization}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 border-t pt-4">
          {enrolment.connected ? (
            <>
              <Link
                href={`/hmrc/obligations?enrolmentId=${encodeURIComponent(enrolment.id)}`}
                className="text-primary focus-visible:ring-ring inline-flex min-h-11 items-center gap-2 font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
              >
                <CalendarCheck aria-hidden="true" className="size-5" />
                View reporting deadlines
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
              <Button
                type="button"
                variant="outline"
                disabled={refreshMutation.isPending || needsReauthorization}
                onClick={() => refreshMutation.mutate()}
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-4 ${refreshMutation.isPending ? "animate-spin" : ""}`}
                />
                {refreshMutation.isPending
                  ? "Refreshing…"
                  : "Refresh from HMRC"}
              </Button>
            </>
          ) : (
            <>
              <Link
                href={`/hmrc/obligations?enrolmentId=${encodeURIComponent(enrolment.id)}`}
                className="text-primary focus-visible:ring-ring inline-flex min-h-11 items-center gap-2 font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
              >
                <CalendarCheck aria-hidden="true" className="size-5" />
                View reporting deadlines
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
              <ConnectForm enrolmentId={enrolment.id} />
            </>
          )}
        </div>
      </div>
    </article>
  );
}

export function DashboardPage({
  initialCallbackStatus,
}: {
  initialCallbackStatus?: CallbackStatus;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const enrolmentsQuery = useHmrcEnrolments();
  const [callbackStatus, setCallbackStatus] = useState(initialCallbackStatus);
  const [showManageServices, setShowManageServices] = useState(false);

  useEffect(() => {
    if (!initialCallbackStatus) return;

    router.replace("/dashboard", { scroll: false });
    const timeout = window.setTimeout(() => setCallbackStatus(undefined), 5000);
    return () => window.clearTimeout(timeout);
  }, [initialCallbackStatus, router]);

  const incomeTaxEnrolments =
    enrolmentsQuery.data?.filter(
      ({ serviceType, configuredBusinessTypes }) =>
        serviceType === "mtd_income_tax" && configuredBusinessTypes.includes("uk-property"),
    ) ?? [];

  async function handleConnected() {
    await queryClient.invalidateQueries({ queryKey: ["hmrc", "enrolments"] });
    setShowManageServices(false);
    router.replace("/dashboard");
  }

  if (enrolmentsQuery.isPending) {
    return (
      <main className="bg-muted/30 flex min-h-[calc(100dvh-4rem)] items-center justify-center px-4">
        <p role="status" className="text-muted-foreground">
          Loading your tax services…
        </p>
      </main>
    );
  }

  if (enrolmentsQuery.isError) {
    return (
      <main className="bg-muted/30 flex min-h-[calc(100dvh-4rem)] items-center justify-center px-4">
        <section
          role="alert"
          className="bg-card max-w-lg rounded-2xl border p-6"
        >
          <h1 className="text-lg font-semibold">Unable to load tax services</h1>
          <p className="text-destructive mt-2">
            {enrolmentsQuery.error.message}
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
      </main>
    );
  }

  if (incomeTaxEnrolments.length === 0) {
    return <TaxServiceOnboarding onConnected={() => void handleConnected()} />;
  }

  if (showManageServices) {
    return (
      <TaxServiceOnboarding
        configured
        showWelcome={false}
        onConnected={() => void handleConnected()}
        onClose={() => setShowManageServices(false)}
      />
    );
  }

  return (
    <main className="bg-muted/30 min-h-[calc(100dvh-4rem)] px-4 py-8 sm:px-8 sm:py-12">
      <section className="bg-card mx-auto max-w-6xl rounded-3xl border p-5 sm:p-8 lg:p-10">
        <header className="mb-7 flex items-center justify-between gap-4 sm:mb-9">
          <div>
            <p className="text-muted-foreground text-sm">RealBalance</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              Dashboard
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowManageServices(true)}
            >
              Manage services
            </Button>
            <CircleUserRound
              aria-hidden="true"
              className="hidden size-8 shrink-0 sm:block sm:size-9"
            />
          </div>
        </header>

        {callbackStatus === "connected" && (
          <p
            role="status"
            className="mb-8 flex min-h-16 items-center gap-4 rounded-xl border border-green-700/50 px-5 text-lg text-green-800 sm:min-h-20 sm:px-7 sm:text-xl"
          >
            <CheckCircle2 aria-hidden="true" className="size-6 shrink-0" />
            HMRC connected successfully
          </p>
        )}
        {callbackStatus === "failed" && (
          <p
            role="alert"
            className="border-destructive/40 bg-destructive/5 text-destructive mb-8 flex min-h-16 items-center gap-4 rounded-xl border px-5 text-lg sm:min-h-20 sm:px-7 sm:text-xl"
          >
            HMRC connection was not completed. You can try again at any time.
          </p>
        )}
        {callbackStatus === "no_matching_businesses" && (
          <p
            role="alert"
            className="border-destructive/40 bg-destructive/5 text-destructive mb-8 flex min-h-16 items-center gap-4 rounded-xl border px-5 text-lg sm:min-h-20 sm:px-7 sm:text-xl"
          >
            HMRC is connected, but no matching configured business was found.
            You can refresh later.
          </p>
        )}

        <section aria-labelledby="tax-services-heading">
          <h2
            id="tax-services-heading"
            className="mb-6 text-2xl font-semibold tracking-tight sm:mb-8 sm:text-3xl"
          >
            Your tax services
          </h2>
          <div className="space-y-5">
            {incomeTaxEnrolments.map((enrolment) => (
              <TaxServiceCard key={enrolment.id} enrolment={enrolment} />
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
