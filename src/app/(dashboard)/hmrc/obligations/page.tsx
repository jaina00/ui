import { ObligationsPage } from "@/features/hmrc-obligations/components/obligations-page";

export default async function IncomeTaxObligationsRoute({
  searchParams,
}: {
  searchParams: Promise<{
    enrolmentId?: string;
    businessId?: string;
    taxYear?: string;
    resume?: string;
  }>;
}) {
  const { enrolmentId, businessId, taxYear, resume } = await searchParams;
  return (
    <ObligationsPage
      initialEnrolmentId={enrolmentId}
      initialBusinessId={businessId}
      initialTaxYear={taxYear}
      initialResumeSync={resume === "sync"}
    />
  );
}
