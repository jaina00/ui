import { Suspense } from "react";
import { OwnershipPage } from "@/features/properties/ownership-pages";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<main className="p-8">Loading ownership…</main>}>
      <OwnershipPage />
    </Suspense>
  );
}
