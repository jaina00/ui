import { ObligationsPage } from "@/features/hmrc-obligations/components/obligations-page";

export default async function IncomeTaxObligationsRoute({
  searchParams,
}: {
  searchParams: Promise<{ enrolmentId?: string }>;
}) {
  const { enrolmentId } = await searchParams;
  return <ObligationsPage initialEnrolmentId={enrolmentId} />;
}
