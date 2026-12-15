import type { ReactNode } from "react";
import { DashboardLayout } from "@/features/auth/dashboard-layout";
import { resolveDashboardMockScenario } from "@/features/dashboard/data/config";

export default function AuthenticatedDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const dashboardPreview =
    resolveDashboardMockScenario(
      process.env.NODE_ENV,
      process.env.INCOME_TAX_DASHBOARD_SOURCE,
      process.env.INCOME_TAX_DASHBOARD_SCENARIO,
    ) !== undefined;
  return (
    <DashboardLayout dashboardPreview={dashboardPreview}>
      {children}
    </DashboardLayout>
  );
}
