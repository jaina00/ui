import { OwnerDetailPage } from "@/features/properties/owners-pages";
import { Suspense } from "react";
export const instant = false;
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<main className="p-8">Loading owner…</main>}>
      <OwnerDetailPage id={id} />
    </Suspense>
  );
}
