"use client";

import {
  BriefcaseBusiness,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  CirclePlus,
  CircleUserRound,
  Landmark,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useHmrcEnrolments } from "@/features/hmrc-obligations/hooks/use-hmrc-enrolments";
import type { HmrcEnrolment } from "@/features/hmrc-obligations/types";

type CallbackStatus = "connected" | "failed";

function TaxServiceCard({ enrolment }: { enrolment: HmrcEnrolment }) {
  return (
    <article className="bg-card rounded-2xl border p-5 sm:p-8">
      <div className="flex items-center justify-between gap-4 border-b pb-5 sm:pb-7">
        <div className="flex min-w-0 items-center gap-4">
          <Landmark aria-hidden="true" className="size-8 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xl font-semibold sm:text-2xl">
              MTD Income Tax
            </h3>
            <p className="text-muted-foreground mt-1 text-base sm:text-lg">
              Individual taxpayer
            </p>
          </div>
        </div>
        <span
          className={
            enrolment.connected
              ? "shrink-0 rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-800"
              : "bg-muted text-muted-foreground shrink-0 rounded-full px-3 py-1 text-sm font-medium"
          }
        >
          {enrolment.connected ? "Connected" : "Not connected"}
        </span>
      </div>

      {enrolment.connected ? (
        <div className="divide-y">
          <Link
            href={`/hmrc/obligations?enrolmentId=${encodeURIComponent(enrolment.id)}`}
            className="hover:text-primary focus-visible:ring-ring flex min-h-16 items-center gap-4 py-4 text-lg focus-visible:ring-2 focus-visible:outline-none sm:min-h-18"
          >
            <CalendarCheck aria-hidden="true" className="size-6 shrink-0" />
            <span>View obligations</span>
            <ChevronRight
              aria-hidden="true"
              className="ml-auto size-6 shrink-0"
            />
          </Link>
          <button
            type="button"
            disabled
            className="flex min-h-16 w-full cursor-not-allowed items-center gap-4 py-4 text-left text-lg opacity-50 sm:min-h-18"
          >
            <BriefcaseBusiness aria-hidden="true" className="size-6 shrink-0" />
            <span>View businesses</span>
            <ChevronRight
              aria-hidden="true"
              className="ml-auto size-6 shrink-0"
            />
          </button>
          <button
            type="button"
            disabled
            className="flex min-h-16 w-full cursor-not-allowed items-center gap-4 py-4 text-left text-lg opacity-50 sm:min-h-18"
          >
            <Settings aria-hidden="true" className="size-6 shrink-0" />
            <span>Manage HMRC connection</span>
            <ChevronRight
              aria-hidden="true"
              className="ml-auto size-6 shrink-0"
            />
          </button>
        </div>
      ) : (
        <div className="pt-5">
          <form action="/api/hmrc/oauth/start" method="post">
            <input type="hidden" name="enrolment_id" value={enrolment.id} />
            <button
              type="submit"
              className="text-primary focus-visible:ring-ring inline-flex min-h-12 items-center gap-3 font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
            >
              Connect to HMRC
              <ChevronRight aria-hidden="true" className="size-5" />
            </button>
          </form>
        </div>
      )}
    </article>
  );
}

export function DashboardPage({
  initialCallbackStatus,
}: {
  initialCallbackStatus?: CallbackStatus;
}) {
  const router = useRouter();
  const enrolmentsQuery = useHmrcEnrolments();
  const [callbackStatus, setCallbackStatus] = useState(initialCallbackStatus);

  useEffect(() => {
    if (!initialCallbackStatus) return;

    router.replace("/dashboard", { scroll: false });
    const timeout = window.setTimeout(() => setCallbackStatus(undefined), 5000);
    return () => window.clearTimeout(timeout);
  }, [initialCallbackStatus, router]);

  const incomeTaxEnrolments =
    enrolmentsQuery.data?.filter(
      ({ serviceType }) => serviceType === "mtd_income_tax",
    ) ?? [];

  return (
    <main className="bg-muted/30 min-h-[calc(100dvh-4rem)] px-4 py-8 sm:px-8 sm:py-12">
      <section className="bg-card mx-auto max-w-6xl rounded-3xl border p-5 sm:p-8 lg:p-10">
        <header className="mb-7 flex items-center justify-between gap-4 sm:mb-9">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Dashboard
          </h1>
          <CircleUserRound
            aria-hidden="true"
            className="size-8 shrink-0 sm:size-9"
          />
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
            HMRC connection failed. Please try again.
          </p>
        )}

        <section aria-labelledby="tax-services-heading">
          <h2
            id="tax-services-heading"
            className="mb-6 text-2xl font-semibold tracking-tight sm:mb-8 sm:text-3xl"
          >
            Your tax services
          </h2>

          {enrolmentsQuery.isPending ? (
            <p role="status" className="text-muted-foreground py-5">
              Loading your tax services…
            </p>
          ) : enrolmentsQuery.isError ? (
            <p role="alert" className="text-destructive py-5">
              {enrolmentsQuery.error.message}
            </p>
          ) : incomeTaxEnrolments.length === 0 ? (
            <p className="text-muted-foreground rounded-2xl border p-6">
              You don&apos;t have any tax services yet.
            </p>
          ) : (
            <div className="space-y-5">
              {incomeTaxEnrolments.map((enrolment) => (
                <TaxServiceCard key={enrolment.id} enrolment={enrolment} />
              ))}
            </div>
          )}
        </section>

        <button
          type="button"
          disabled
          className="mt-5 flex min-h-24 w-full cursor-not-allowed items-start gap-4 rounded-2xl border p-5 text-left opacity-60 sm:mt-7 sm:min-h-28 sm:p-7"
        >
          <CirclePlus aria-hidden="true" className="mt-1 size-6 shrink-0" />
          <span>
            <span className="flex flex-wrap items-center gap-3 text-xl font-semibold">
              Add tax service
              <span className="bg-muted text-muted-foreground rounded-full px-3 py-1 text-xs font-medium">
                Coming soon
              </span>
            </span>
            <span className="text-muted-foreground mt-2 block text-base sm:text-lg">
              Enrol in additional tax services
            </span>
          </span>
        </button>
      </section>
    </main>
  );
}
