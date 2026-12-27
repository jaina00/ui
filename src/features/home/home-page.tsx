"use client";

import { Building2, CalendarDays, KeyRound } from "lucide-react";
import { useAuthenticatedUser } from "@/features/auth/use-authenticated-user";
import { useQuery } from "@tanstack/react-query";
import { listProperties } from "@/features/properties/api";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";

function OverviewCard({
  title,
  icon: Icon,
  value,
}: {
  title: string;
  icon: typeof Building2;
  value?: number;
}) {
  return (
    <article className="border-app-border bg-card flex min-h-36 flex-col justify-between rounded-xl border p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-app-foreground text-[15px] font-medium">{title}</h3>
        <Icon
          aria-hidden="true"
          className="text-app-secondary size-5 stroke-[1.7]"
        />
      </div>
      <p
        aria-label={
          value === undefined ? `${title} count unavailable` : undefined
        }
        className="text-app-foreground text-[30px] leading-none font-medium tabular-nums"
      >
        {value ?? "—"}
      </p>
    </article>
  );
}

export function HomePage() {
  const { data: user } = useAuthenticatedUser();
  const workspaceId = useWorkspaceSelection()?.id;
  const { data: properties } = useQuery({
    queryKey: ["properties", workspaceId, "home-count"],
    queryFn: () => listProperties(workspaceId!, { pageSize: 1 }),
    enabled: !!workspaceId,
  });
  const name = user?.first_name || "there";
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-9 sm:px-8 lg:py-12">
      <header>
        <h1 className="text-app-foreground text-[30px] leading-tight font-medium tracking-tight">
          Welcome, {name}
        </h1>
        <p className="text-app-secondary mt-2 text-sm">
          Manage your properties, business and finances in one place.
        </p>
      </header>
      <section className="mt-10" aria-labelledby="overview-heading">
        <h2
          id="overview-heading"
          className="text-app-foreground text-xl font-medium"
        >
          Your overview
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <OverviewCard
            title="Properties"
            icon={Building2}
            value={properties?.total}
          />
          <OverviewCard title="Tenancies" icon={KeyRound} />
        </div>
      </section>
      <section className="mt-10" aria-labelledby="activities-heading">
        <h2
          id="activities-heading"
          className="text-app-foreground text-xl font-medium"
        >
          Upcoming activities
        </h2>
        <div className="border-app-border bg-card mt-4 flex min-h-64 flex-col items-center justify-center rounded-xl border px-6 py-10 text-center">
          <CalendarDays
            aria-hidden="true"
            className="text-app-secondary size-6 stroke-[1.5]"
          />
          <h3 className="text-app-foreground mt-4 text-[15px] font-medium">
            No activities to display
          </h3>
          <p className="text-app-secondary mt-2 max-w-md text-[13px] leading-5">
            Your upcoming tax deadlines, tenancy dates and compliance renewals
            will appear here.
          </p>
        </div>
      </section>
    </main>
  );
}
