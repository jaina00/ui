"use client";

import Link from "next/link";
import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import {
  BriefcaseBusiness,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Globe2,
  House,
  Info,
  AlertCircle,
  Clock3,
  HelpCircle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  daysUntilDeadline,
  formatUkLongDate,
  getBusinessDisplayName,
  getQuarterForPeriodEnd,
  getQuarterlyStatus,
  getTaxYearForDate,
  type QuarterlyStatus,
} from "@/features/hmrc-obligations/model";
import type {
  HmrcBusiness,
  IncomeTaxObligation,
} from "@/features/hmrc-obligations/types";

type BusinessCardProps = { business: HmrcBusiness; interactive?: boolean } & (
  | {
      managed: true;
      obligations: IncomeTaxObligation[];
      today: string;
      taxYear: string | null;
      href: string;
    }
  | { managed: false; onSetUp: () => void }
);

export function businessDisplayName(business: HmrcBusiness): string {
  return business.businessType === "uk-property"
    ? "UK property"
    : getBusinessDisplayName(business.businessType, business.tradingName);
}

const businessTypeOrder: Record<HmrcBusiness["businessType"], number> = {
  "uk-property": 0,
  "foreign-property": 1,
  "self-employment": 2,
  "property-unspecified": 3,
};

export function compareBusinesses(
  left: HmrcBusiness,
  right: HmrcBusiness,
): number {
  return (
    businessTypeOrder[left.businessType] -
      businessTypeOrder[right.businessType] ||
    businessDisplayName(left).localeCompare(
      businessDisplayName(right),
      "en-GB",
      { sensitivity: "base" },
    ) ||
    left.businessId.localeCompare(right.businessId, "en-GB")
  );
}

export function BusinessIdentity({
  business,
  heading = false,
  status,
  tone = "navy",
}: {
  business: HmrcBusiness;
  heading?: boolean;
  status?: string;
  tone?: "navy" | "error" | "warning";
}) {
  const name = businessDisplayName(business);
  const Icon =
    business.businessType === "self-employment"
      ? BriefcaseBusiness
      : business.businessType === "foreign-property"
        ? Globe2
        : House;
  const Container = heading ? "div" : "span";
  const TextContainer = heading ? "div" : "span";
  const Name = heading ? "h4" : "span";

  return (
    <Container className="flex min-w-0 flex-1 items-start gap-3">
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone === "error" ? "bg-destructive/10 text-destructive" : tone === "warning" ? "bg-warning/10 text-warning-foreground" : "bg-brand-navy/10 text-brand-navy"}`}
      >
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <TextContainer className="min-w-0 flex-1 pt-0.5">
        <Name className="text-brand-navy block font-semibold break-words">
          {name}
        </Name>
        {business.businessType === "self-employment" &&
          name !== "Self-employment" && (
            <span className="text-muted-foreground mt-0.5 block text-sm">
              Self-employment
            </span>
          )}
        {status && (
          <span className="text-muted-foreground mt-1 block text-xs">
            {status}
          </span>
        )}
      </TextContainer>
    </Container>
  );
}

export function BusinessIdPopover({ business }: { business: HmrcBusiness }) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">(
    "idle",
  );

  async function copyBusinessId() {
    try {
      await navigator.clipboard.writeText(business.businessId);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }

  return (
    <Popover.Root onOpenChange={(open) => open && setCopyStatus("idle")}>
      <Popover.Trigger
        aria-label={`HMRC business ID for ${businessDisplayName(business)}`}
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
  );
}

const statusLabels: Record<QuarterlyStatus, string> = {
  submitted: "Submitted",
  overdue: "Overdue",
  "due-today": "Due today",
  "due-soon": "Due soon",
  upcoming: "Upcoming",
  unknown: "Unknown",
};

export function statusTone(status: QuarterlyStatus): string {
  if (status === "submitted") return "bg-success/10 text-success-foreground";
  if (status === "overdue")
    return "bg-destructive/10 text-destructive-foreground";
  if (status === "due-today" || status === "due-soon")
    return "bg-warning/10 text-warning-foreground";
  return "bg-background text-muted-foreground";
}

export function BusinessCard(props: BusinessCardProps) {
  const { business } = props;
  const yearObligations = props.managed
    ? props.obligations.filter(
        (item) => getTaxYearForDate(item.period_end) === props.taxYear,
      )
    : [];
  const quarters = [1, 2, 3, 4] as const;
  const quarterItems = quarters.map((quarter) =>
    yearObligations.find(
      (item) => getQuarterForPeriodEnd(item.period_end) === quarter,
    ),
  );
  const next = yearObligations
    .filter(
      (item) =>
        item.status === "open" &&
        getQuarterlyStatus(item, props.managed ? props.today : undefined) !==
          "overdue" &&
        daysUntilDeadline(
          item.due_date,
          props.managed ? props.today : undefined,
        ) !== null,
    )
    .sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  const nextStatus = next
    ? getQuarterlyStatus(next, props.managed ? props.today : undefined)
    : null;
  const daysUntil =
    next && props.managed
      ? daysUntilDeadline(next.due_date, props.today)
      : null;
  const allCompleted = quarterItems.every(
    (item) => item?.status === "fulfilled",
  );

  return (
    <article
      className={`bg-card flex h-full min-w-0 rounded-xl border p-4 sm:p-5 ${props.managed ? "flex-col" : "flex-col gap-3 sm:flex-row sm:items-center"}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <BusinessIdentity business={business} heading />
        {props.managed && <BusinessIdPopover business={business} />}
      </div>

      {props.managed ? (
        <>
          <div
            className="mt-5 grid grid-cols-4 gap-2"
            aria-label={`Quarterly reporting for ${props.taxYear ?? "available tax year"}`}
          >
            {quarters.map((quarter, index) => {
              const status = getQuarterlyStatus(
                quarterItems[index],
                props.today,
              );
              const Icon =
                status === "submitted"
                  ? CheckCircle2
                  : status === "overdue"
                    ? AlertCircle
                    : status === "due-today" || status === "due-soon"
                      ? Clock3
                      : HelpCircle;
              return (
                <div
                  key={quarter}
                  className={`flex min-w-0 flex-col items-center rounded-lg px-1 py-3 text-center ${statusTone(status)}`}
                >
                  <span className="text-xs font-semibold">Q{quarter}</span>
                  <Icon aria-hidden="true" className="mt-2 size-4" />
                  <span className="mt-1 text-xs">{statusLabels[status]}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-5">
            <div className="flex items-start gap-2 text-sm">
              <CalendarClock
                aria-hidden="true"
                className="text-muted-foreground mt-0.5 size-4"
              />
              <div>
                <p className="text-muted-foreground text-xs">
                  {next ? "Next deadline" : "Quarterly reporting"}
                </p>
                <p className="text-brand-navy mt-0.5 font-semibold">
                  {next
                    ? formatUkLongDate(next.due_date)
                    : allCompleted
                      ? "All quarterly submissions completed"
                      : "No upcoming deadline available"}
                </p>
                {nextStatus === "due-today" && (
                  <p className="text-warning-foreground text-xs">Due today</p>
                )}
                {nextStatus === "due-soon" && daysUntil !== null && (
                  <p className="text-warning-foreground text-xs">
                    Due in {daysUntil} days
                  </p>
                )}
              </div>
            </div>
            {props.interactive === false ? (
              <span
                aria-disabled="true"
                className="text-muted-foreground inline-flex items-center gap-1 text-sm font-semibold"
              >
                View returns{" "}
                <ChevronRight aria-hidden="true" className="size-4" />
              </span>
            ) : (
              <Link
                className="text-primary focus-visible:ring-ring inline-flex items-center gap-1 rounded-sm text-sm font-semibold hover:underline focus-visible:ring-2 focus-visible:outline-none"
                href={props.href}
              >
                View returns{" "}
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
            )}
          </div>
        </>
      ) : (
        <div className="flex shrink-0 items-center gap-2 sm:ml-auto">
          <Button
            type="button"
            variant="outline"
            disabled={props.interactive === false}
            onClick={props.onSetUp}
          >
            Set up
          </Button>
          <BusinessIdPopover business={business} />
        </div>
      )}
    </article>
  );
}
