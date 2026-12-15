import { DashboardPage } from "@/features/dashboard/components/dashboard-page";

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

  return (
    <DashboardPage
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
