"use client";

import Link from "next/link";
import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import {
  BriefcaseBusiness,
  CalendarClock,
  Check,
  ChevronRight,
  Copy,
  Globe2,
  House,
  Info,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getBusinessDisplayName,
  isOverdue,
} from "@/features/hmrc-obligations/model";
import type {
  HmrcBusiness,
  IncomeTaxObligation,
} from "@/features/hmrc-obligations/types";

type BusinessCardProps = { business: HmrcBusiness } & (
  | {
      managed: true;
      obligations: IncomeTaxObligation[];
      today: string;
      href: string;
    }
  | { managed: false; onSetUp: () => void }
);

export function businessDisplayName(business: HmrcBusiness): string {
  return business.businessType === "uk-property"
    ? "UK property"
    : getBusinessDisplayName(business.businessType, business.tradingName);
}

function formatDeadlineDate(value: string): string {
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function BusinessCard(props: BusinessCardProps) {
  const { business } = props;
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const name = businessDisplayName(business);
  const Icon =
    business.businessType === "self-employment"
      ? BriefcaseBusiness
      : business.businessType === "foreign-property"
        ? Globe2
        : House;
  const open = props.managed
    ? props.obligations.filter((item) => item.status === "open")
    : [];
  const submittedCount = props.managed
    ? props.obligations.filter((item) => item.status === "fulfilled").length
    : 0;
  const next = [...open].sort((a, b) =>
    a.due_date.localeCompare(b.due_date),
  )[0];
  const overdue = props.managed && next ? isOverdue(next, props.today) : false;
  const daysUntil =
    props.managed && next
      ? Math.ceil(
          (Date.parse(`${next.due_date}T12:00:00Z`) -
            Date.parse(`${props.today}T12:00:00Z`)) /
            86_400_000,
        )
      : null;
  const approaching = daysUntil !== null && daysUntil >= 0 && daysUntil <= 30;

  async function copyBusinessId() {
    try {
      await navigator.clipboard.writeText(business.businessId);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }

  return (
    <article className="bg-card flex h-full min-w-0 flex-col rounded-xl border p-4 sm:p-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="bg-brand-navy/10 text-brand-navy flex size-10 shrink-0 items-center justify-center rounded-xl">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h4 className="text-brand-navy font-semibold break-words">{name}</h4>
          {business.businessType === "self-employment" &&
            name !== "Self-employment" && (
              <p className="text-muted-foreground mt-0.5 text-sm">
                Self-employment
              </p>
            )}
        </div>
        <Popover.Root onOpenChange={(open) => open && setCopyStatus("idle")}>
          <Popover.Trigger
            aria-label={`HMRC business ID for ${name}`}
            className="text-muted-foreground hover:bg-background hover:text-brand-navy focus-visible:ring-ring flex size-8 shrink-0 items-center justify-center rounded-lg focus-visible:ring-2 focus-visible:outline-none"
          >
            <Info aria-hidden="true" className="size-4" />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              side="bottom"
              align="end"
              sideOffset={6}
              className="z-50"
            >
              <Popover.Popup className="bg-popover text-popover-foreground w-64 max-w-[calc(100vw-2rem)] rounded-xl border p-4 shadow-sm outline-none">
                <div className="flex items-start justify-between gap-2">
                  <Popover.Title className="text-brand-navy text-sm font-semibold">
                    HMRC business ID
                  </Popover.Title>
                  <Popover.Close
                    aria-label="Close business details"
                    className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </Popover.Close>
                </div>
                <p className="mt-2 font-mono text-sm break-all select-all">
                  {business.businessId}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => void copyBusinessId()}
                >
                  {copyStatus === "copied" ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <Copy aria-hidden="true" />
                  )}
                  {copyStatus === "copied" ? "Copied" : "Copy ID"}
                </Button>
                {copyStatus === "failed" && (
                  <p role="alert" className="text-destructive mt-2 text-xs">
                    Could not copy. Select the ID above to copy it.
                  </p>
                )}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>

      {props.managed ? (
        <>
          <div
            className={`bg-background mt-4 flex items-start gap-3 rounded-lg border-l-2 px-3 py-3 ${overdue ? "border-l-destructive" : approaching ? "border-l-warning" : "border-l-transparent"}`}
          >
            <CalendarClock
              aria-hidden="true"
              className={`mt-0.5 size-4 shrink-0 ${overdue ? "text-destructive" : approaching ? "text-warning" : "text-primary"}`}
            />
            <div className="min-w-0 text-sm">
              <p className="text-muted-foreground">Next deadline</p>
              <p className="text-brand-navy mt-0.5 font-semibold">
                {next
                  ? formatDeadlineDate(next.due_date)
                  : "No outstanding deadlines"}
              </p>
              {overdue && (
                <p className="text-destructive-foreground mt-1 text-xs font-semibold">
                  Overdue
                </p>
              )}
              {approaching && !overdue && (
                <p className="text-warning-foreground mt-1 text-xs font-semibold">
                  Due soon
                </p>
              )}
            </div>
          </div>
          <p className="text-muted-foreground mt-3 text-sm">
            {open.length} open · {submittedCount} submitted
          </p>
          <Link
            className="text-primary focus-visible:ring-ring mt-auto inline-flex w-fit items-center gap-1 rounded-sm pt-3 text-sm font-semibold hover:underline focus-visible:ring-2 focus-visible:outline-none"
            href={props.href}
          >
            View reporting deadlines
            <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        </>
      ) : (
        <div className="mt-auto pt-4">
          <Button type="button" variant="outline" onClick={props.onSetUp}>
            Set up
          </Button>
        </div>
      )}
    </article>
  );
}
