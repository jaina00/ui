import { DashboardPage } from "@/features/dashboard/components/dashboard-page";

export default async function DashboardRoute({
  searchParams,
}: {
  searchParams: Promise<{ hmrc?: string | string[] }>;
}) {
  const { hmrc } = await searchParams;
  const callbackStatus =
    hmrc === "connected" || hmrc === "failed" ? hmrc : undefined;

  return <DashboardPage initialCallbackStatus={callbackStatus} />;
}
