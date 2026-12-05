import type { ReactNode } from "react";
import { DashboardLayout } from "@/features/auth/dashboard-layout";

export default function AuthenticatedDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <DashboardLayout>{children}</DashboardLayout>;
}
