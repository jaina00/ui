import { Suspense } from "react";
import localFont from "next/font/local";
import { WorkspaceSetup } from "@/features/workspaces/workspace-setup";

const inter = localFont({
  src: "../../../fonts/inter-variable.ttf",
  variable: "--font-auth-inter",
  weight: "100 900",
  display: "swap",
});

export default function WorkspaceSetupPage() {
  return (
    <div className={`${inter.variable} authenticated-app`}>
      <Suspense fallback={<main className="p-8">Loading workspace…</main>}>
        <WorkspaceSetup />
      </Suspense>
    </div>
  );
}
