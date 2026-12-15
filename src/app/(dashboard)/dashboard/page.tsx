import { DashboardPage } from "@/features/dashboard/components/dashboard-page";
import { resolveDashboardMockScenario } from "@/features/dashboard/data/config";

export default async function DashboardRoute({
  searchParams,
}: {
  searchParams: Promise<{
    hmrc?: string | string[];
    enrolmentId?: string | string[];
    resume?: string | string[];
  }>;
}) {
  const { hmrc, enrolmentId, resume } = await searchParams;
  const callbackStatus =
    hmrc === "connected" || hmrc === "failed" ? hmrc : undefined;
  const mockScenario = resolveDashboardMockScenario(
    process.env.NODE_ENV,
    process.env.INCOME_TAX_DASHBOARD_SOURCE,
    process.env.INCOME_TAX_DASHBOARD_SCENARIO,
  );

  return (
    <DashboardPage
      mockScenario={mockScenario}
      initialCallbackStatus={callbackStatus}
      initialEnrolmentId={
        typeof enrolmentId === "string" ? enrolmentId : undefined
      }
      initialResume={
        resume === "discover" || resume === "sync" || resume === "manage"
          ? resume
          : undefined
      }
    />
  );
}
