"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { connectMtdIncomeTax } from "@/features/hmrc-obligations/api";

export function TaxServiceOnboarding({
  onConnected,
}: {
  onConnected: (enrolmentId: string) => void;
}) {
  const [step, setStep] = useState<"service" | "taxpayer" | "connect">(
    "service",
  );
  const [nino, setNino] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function connect() {
    setSubmitting(true);
    setError(null);
    try {
      const result = await connectMtdIncomeTax(nino);
      if (result.status === "authorization_required") {
        window.location.assign(result.authorizationUrl);
      } else {
        onConnected(result.id);
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not connect to HMRC.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function continueToConnect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStep("connect");
  }

  return (
    <main className="bg-muted/30 min-h-[calc(100dvh-4rem)] px-4 py-10">
      <section className="bg-card mx-auto max-w-2xl rounded-2xl border p-6 sm:p-8">
        {step === "service" ? (
          <>
            <h1 className="text-3xl font-semibold">Choose a tax service</h1>
            <p className="text-muted-foreground mt-3">
              Connect once to discover your Income Tax businesses, then choose
              which to manage.
            </p>
            <div className="mt-6 space-y-3">
              <div className="rounded-lg border p-4">
                <h2 className="font-semibold">
                  Making Tax Digital for Income Tax
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  UK property, foreign property and self-employment.
                </p>
                <Button
                  type="button"
                  className="mt-4"
                  onClick={() => setStep("taxpayer")}
                >
                  Set up
                </Button>
              </div>
              {(["VAT", "PAYE", "Corporation Tax"] as const).map((name) => (
                <div
                  key={name}
                  className="flex items-center justify-between rounded-lg border p-4"
                >
                  <span>{name}</span>
                  <span className="text-muted-foreground text-sm">
                    Coming Soon
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : step === "taxpayer" ? (
          <>
            <h1 className="text-3xl font-semibold">Taxpayer details</h1>
            <p className="text-muted-foreground mt-3">
              Enter your National Insurance number to connect to HMRC.
            </p>
            <form onSubmit={continueToConnect} className="mt-6 space-y-4">
              <label htmlFor="nino" className="block font-medium">
                National Insurance number
              </label>
              <Input
                id="nino"
                name="nino"
                value={nino}
                required
                maxLength={9}
                autoComplete="off"
                onChange={(event) =>
                  setNino(event.target.value.replace(/\s/g, "").toUpperCase())
                }
              />
              <div className="flex gap-3">
                <Button type="submit">Continue</Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep("service")}
                >
                  Back
                </Button>
              </div>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-semibold">Connect to HMRC</h1>
            <p className="text-muted-foreground mt-3">
              HMRC will share your registered Income Tax businesses. You will
              choose which ones to manage after connecting.
            </p>
            {error && (
              <p role="alert" className="text-destructive mt-4">
                {error}
              </p>
            )}
            <div className="mt-6 flex gap-3">
              <Button
                type="button"
                disabled={submitting}
                onClick={() => void connect()}
              >
                {submitting ? "Connecting…" : "Connect to HMRC"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep("taxpayer")}
              >
                Back
              </Button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
