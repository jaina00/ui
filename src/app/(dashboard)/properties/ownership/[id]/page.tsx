import { OwnershipDetailPage } from "@/features/properties/ownership-pages";

export const instant = false;

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OwnershipDetailPage id={id} />;
}
