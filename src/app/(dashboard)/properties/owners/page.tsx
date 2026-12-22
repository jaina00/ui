import { OwnersPage } from "@/features/properties/owners-pages";
import { Suspense } from "react";
export const instant = false;
export default function Page() {
  return (
    <Suspense fallback={<main className="p-8">Loading owners…</main>}>
      <OwnersPage />
    </Suspense>
  );
}
