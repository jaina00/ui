import { OwnerFormPage } from "@/features/properties/owners-pages";
import { Suspense } from "react";
export const instant = false;
export default function Page() {
  return (
    <Suspense fallback={<main className="p-8">Loading identity form…</main>}>
      <OwnerFormPage currentUser />
    </Suspense>
  );
}
