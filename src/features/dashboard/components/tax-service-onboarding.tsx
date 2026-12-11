"use client";

import {
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronRight,
  CircleDollarSign,
  Info,
  Landmark,
  ReceiptText,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createMtdLandlordsService } from "@/features/hmrc-obligations/api";

const services: {
  name: string;
  description: string;
  icon: LucideIcon;
  available: boolean;
}[] = [
  {
    name: "MTD for Landlords",
    description:
      "Manage rental income, expenses and quarterly submissions to HMRC.",
    icon: Landmark,
    available: true,
  },
  {
    name: "MTD for Self-employed",
    description: "Manage business income, expenses and quarterly submissions.",
    icon: BriefcaseBusiness,
    available: false,
  },
  {
    name: "VAT",
    description: "Manage VAT requirements and returns.",
    icon: ReceiptText,
    available: false,
  },
  {
    name: "PAYE",
    description: "Manage payroll and employer tax requirements.",
    icon: UserRound,
    available: false,
  },
  {
    name: "Corporation Tax",
    description: "Manage corporation tax requirements.",
    icon: Building2,
    available: false,
  },
];

function ServiceSelection({
  configured,
  showWelcome,
  onSetUp,
  onClose,
}: {
  configured: boolean;
  showWelcome: boolean;
  onSetUp: () => void;
  onClose?: () => void;
}) {
  return (
    <main className="bg-muted/30 min-h-[calc(100dvh-4rem)] px-4 py-8 sm:px-8 sm:py-12">
      <section className="mx-auto max-w-6xl">
        <header className="mb-8 max-w-3xl sm:mb-10">
          <div className="bg-primary/10 text-primary mb-5 flex size-12 items-center justify-center rounded-2xl">
            <CircleDollarSign aria-hidden="true" className="size-6" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {showWelcome ? "Welcome to RealBalance" : "Manage services"}
          </h1>
          <p className="text-muted-foreground mt-3 text-base leading-7 sm:text-lg">
            {showWelcome
              ? "Let's get your tax services set up. Select the services you would like to manage."
              : "Review your configured tax services and explore what's coming next."}
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map(({ name, description, icon: Icon, available }) => {
            const isConfigured = configured && name === "MTD for Landlords";
            return (
              <article
                key={name}
                className="bg-card flex min-h-60 flex-col rounded-2xl border p-5 sm:p-6"
              >
                <div className="mb-5 flex items-start justify-between gap-3">
                  <span className="bg-muted flex size-11 shrink-0 items-center justify-center rounded-xl">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  {isConfigured ? (
                    <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">
                      Configured
                    </span>
                  ) : !available ? (
                    <span className="bg-muted text-muted-foreground rounded-full px-3 py-1 text-xs font-medium">
                      Coming soon
                    </span>
                  ) : null}
                </div>
                <h2 className="text-lg font-semibold">{name}</h2>
                <p className="text-muted-foreground mt-2 flex-1 text-sm leading-6">
                  {description}
                </p>
                {isConfigured ? (
                  <p className="text-muted-foreground mt-5 flex min-h-10 items-center gap-2 text-sm">
                    <Check aria-hidden="true" className="size-4" />
                    Already part of your tax services
                  </p>
                ) : available ? (
                  <Button
                    type="button"
                    className="mt-5 min-h-10 w-fit"
                    onClick={onSetUp}
                  >
                    Set up
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled
                    className="mt-5 w-fit"
                  >
                    Coming soon
                  </Button>
                )}
              </article>
            );
          })}
        </div>
        {onClose && (
          <Button
            type="button"
            variant="outline"
            className="mt-6"
            onClick={onClose}
          >
            Back to dashboard
          </Button>
        )}
      </section>
    </main>
  );
}

export function TaxServiceOnboarding({
  configured = false,
  showWelcome = true,
  onSetUp,
  onClose,
  onCreated,
}: {
  configured?: boolean;
  showWelcome?: boolean;
  onSetUp?: () => void;
  onClose?: () => void;
  onCreated: (enrolmentId: string) => void;
}) {
  const [step, setStep] = useState<"selection" | "taxpayer">("selection");
  const [nino, setNino] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (step === "selection") {
    return (
      <ServiceSelection
        configured={configured}
        showWelcome={showWelcome}
        onSetUp={onSetUp ?? (() => setStep("taxpayer"))}
        onClose={onClose}
      />
    );
  }

  async function submitTaxpayerDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const enrolment = await createMtdLandlordsService(nino.trim());
      onCreated(enrolment.id);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "We could not set up your tax service. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="bg-muted/30 flex min-h-[calc(100dvh-4rem)] items-start justify-center px-4 py-8 sm:py-12">
      <section className="bg-card w-full max-w-2xl rounded-3xl border p-5 sm:p-8 lg:p-10">
        <p className="text-muted-foreground text-sm font-medium">
          MTD for Landlords · Step 1 of 2
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          Taxpayer details
        </h1>
        <p className="text-muted-foreground mt-2 leading-6">
          Enter your National Insurance number so we can retrieve your rental
          income reporting deadlines when you connect to HMRC.
        </p>

        <form className="mt-5 space-y-4" onSubmit={submitTaxpayerDetails}>
          <div className="space-y-2">
            <label htmlFor="nino" className="text-sm font-medium">
              National Insurance number
            </label>
            <Input
              id="nino"
              name="nino"
              autoComplete="off"
              autoCapitalize="characters"
              required
              maxLength={9}
              value={nino}
              onChange={(event) =>
                setNino(event.target.value.replace(/\s/g, "").toUpperCase())
              }
              aria-describedby={error ? "nino-error" : "nino-help"}
              aria-invalid={Boolean(error)}
            />
            <p id="nino-help" className="text-muted-foreground text-sm">
              For example, QQ 12 34 56 C
            </p>
            {error && (
              <p
                id="nino-error"
                role="alert"
                className="text-destructive text-sm"
              >
                {error}
              </p>
            )}
          </div>
          <aside className="bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-lg px-3 py-2 text-sm leading-5">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <p>
              You must be registered for Making Tax Digital with HMRC before
              submitting updates.{" "}
              <a
                href="https://www.gov.uk/guidance/sign-up-for-making-tax-digital-for-income-tax"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-4"
              >
                Sign up for Making Tax Digital
              </a>
            </p>
          </aside>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={isSubmitting || !nino}>
              {isSubmitting ? "Setting up..." : "Continue"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => {
                setError(null);
                setStep("selection");
              }}
            >
              Back
            </Button>
          </div>
        </form>
      </section>
    </main>
  );
}

export function ConnectHmrcStep({ enrolmentId }: { enrolmentId: string }) {
  return (
    <main className="bg-muted/30 flex min-h-[calc(100dvh-4rem)] items-start justify-center px-4 py-8 sm:py-12">
      <section className="bg-card w-full max-w-2xl rounded-3xl border p-5 sm:p-8 lg:p-10">
        <p className="text-muted-foreground text-sm font-medium">
          MTD for Landlords · Step 2 of 2
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          Connect to HMRC
        </h1>
        <p className="text-muted-foreground mt-3 leading-7">
          Connect your HMRC account to retrieve your rental income reporting
          deadlines and submit Making Tax Digital updates.
        </p>
        <p className="text-muted-foreground mt-3 leading-7">
          You will be redirected to HMRC&apos;s website to sign in and authorise
          RealBalance.
        </p>
        <div className="mt-6">
          <form action="/api/hmrc/oauth/start" method="post">
            <input type="hidden" name="enrolment_id" value={enrolmentId} />
            <Button type="submit">Connect to HMRC</Button>
          </form>
        </div>
      </section>
    </main>
  );
}
