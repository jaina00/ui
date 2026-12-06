import { ObligationsPage } from "@/features/hmrc-obligations/components/obligations-page";

export default async function IncomeTaxObligationsRoute({
  searchParams,
}: {
  searchParams: Promise<{ enrolmentId?: string; hmrc?: string }>;
}) {
  const { enrolmentId, hmrc } = await searchParams;
  const callbackStatus =
    hmrc === "connected" || hmrc === "failed" ? hmrc : undefined;
  return (
    <ObligationsPage
      initialEnrolmentId={enrolmentId}
      initialCallbackStatus={callbackStatus}
    />
  );
}
