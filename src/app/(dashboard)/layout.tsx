import { Suspense, type ReactNode } from "react";
import localFont from "next/font/local";
import { DashboardLayout } from "@/features/auth/dashboard-layout";
import { resolveDashboardMockScenario } from "@/features/dashboard/data/config";

const inter = localFont({
  src: "../../fonts/inter-variable.ttf",
  variable: "--font-auth-inter",
  weight: "100 900",
  display: "swap",
});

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
    <div className={inter.variable}>
      <Suspense
        fallback={
          <main
            className="text-muted-foreground flex min-h-dvh items-center justify-center text-sm"
            role="status"
          >
            Loading application…
          </main>
        }
      >
        <DashboardLayout dashboardPreview={dashboardPreview}>
          {children}
        </DashboardLayout>
      </Suspense>
    </div>
  );
}
