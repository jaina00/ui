import { AlertCircle, Link2Off, RefreshCw } from "lucide-react";
import { ApiRequestError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function ConnectionForm({
  enrolmentId,
  expired = false,
  returnTo,
}: {
  enrolmentId: string;
  expired?: boolean;
  returnTo?: string;
}) {
  return (
    <section
      aria-labelledby="hmrc-connection-heading"
      className="bg-card rounded-xl border p-6 sm:p-8"
    >
      <div className="flex items-start gap-3">
        <Link2Off
          aria-hidden="true"
          className="text-muted-foreground mt-0.5 size-5 shrink-0"
        />
        <div>
          <h2
            id="hmrc-connection-heading"
            className="text-lg font-semibold tracking-tight"
          >
            {expired
              ? "HMRC authorisation expired"
              : "HMRC account not connected"}
          </h2>
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
            {expired
              ? "Reconnect your HMRC account to refresh your reporting deadlines."
              : "Connect your HMRC account to retrieve your reporting deadlines."}
          </p>
        </div>
      </div>

      <form
        action="/api/hmrc/oauth/start"
        method="post"
        className="mt-6 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end"
      >
        <input type="hidden" name="enrolment_id" value={enrolmentId} />
        {returnTo && <input type="hidden" name="return_to" value={returnTo} />}
        <Button type="submit">Continue to HMRC</Button>
      </form>
      <p className="text-muted-foreground mt-3 text-xs">
        HMRC will use the National Insurance number already saved for your tax
        service. RealBalance requests access to income tax information.
      </p>
    </section>
  );
}

export function ObligationErrorState({
  error,
  onRetry,
  isRetrying,
  enrolmentId,
}: {
  error: Error;
  onRetry: () => void;
  isRetrying: boolean;
  enrolmentId: string;
}) {
  if (
    error instanceof ApiRequestError &&
    error.code === "hmrc_account_not_connected"
  ) {
    return <ConnectionForm enrolmentId={enrolmentId} />;
  }

  if (
    error instanceof ApiRequestError &&
    error.code === "hmrc_reauthorization_required"
  ) {
    return <ConnectionForm enrolmentId={enrolmentId} expired />;
  }

  return (
    <section
      role="alert"
      className="border-destructive/30 bg-destructive/5 flex flex-col items-start gap-4 rounded-xl border p-6 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          aria-hidden="true"
          className="text-destructive mt-0.5 size-5 shrink-0"
        />
        <div>
          <h2 className="font-semibold">
            Couldn&apos;t refresh reporting deadlines
          </h2>
          <p className="text-muted-foreground mt-1 text-sm leading-6">
            {error.message ||
              "There was a problem refreshing your reporting deadlines from HMRC."}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={onRetry}
        disabled={isRetrying}
      >
        <RefreshCw aria-hidden="true" className="size-4" />
        Try again
      </Button>
    </section>
  );
}

export function ObligationsLoadingState() {
  return (
    <section
      role="status"
      aria-label="Loading income tax data"
      className="space-y-6"
    >
      <span className="sr-only">Loading income tax data</span>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="bg-card space-y-4 rounded-xl border p-5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-8 w-20" />
          </div>
        ))}
      </div>
      <div className="bg-card space-y-4 rounded-xl border p-5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-11 w-full" />
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    </section>
  );
}
