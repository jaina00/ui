import { ObligationsPage } from "@/features/hmrc-obligations/components/obligations-page";

export default async function IncomeTaxObligationsRoute({
  searchParams,
}: {
  searchParams: Promise<{ enrolmentId?: string; businessId?: string }>;
}) {
  const { enrolmentId, businessId } = await searchParams;
  return (
    <ObligationsPage
      initialEnrolmentId={enrolmentId}
      initialBusinessId={businessId}
    />
  );
}
