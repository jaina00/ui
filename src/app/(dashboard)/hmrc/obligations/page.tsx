import { ObligationsPage } from "@/features/hmrc-obligations/components/obligations-page";

export default async function IncomeTaxObligationsRoute({
  searchParams,
}: {
  searchParams: Promise<{
    enrolmentId?: string;
    businessId?: string;
    resume?: string;
  }>;
}) {
  const { enrolmentId, businessId, resume } = await searchParams;
  return (
    <ObligationsPage
      initialEnrolmentId={enrolmentId}
      initialBusinessId={businessId}
      initialResumeSync={resume === "sync"}
    />
  );
}
