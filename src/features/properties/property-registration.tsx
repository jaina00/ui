"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api/client";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import {
  listOwners,
  registerProperty,
  type RegisterPropertyInput,
} from "./api";
import {
  AllocationFields,
  emptyAllocation,
  formatUkDate,
  allocationUnits,
  ownerName,
  ukToday,
} from "./allocation-fields";
import {
  DetailsFields,
  MortgageFields,
  detailsValidationMessage,
  emptyDetails,
  emptyMortgage,
  mortgageValidationMessage,
} from "./property-forms";

const steps = ["Property details", "Ownership", "Mortgage", "Review"] as const;
const title = (value: string) =>
  value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());

export function registrationErrorMessage(cause: Error | null): string | null {
  if (!cause) return null;
  if (cause instanceof ApiRequestError && cause.code === "invalid_owner") {
    return "An owner in this selection is unavailable. Review your owner choices and try again.";
  }
  if (cause instanceof ApiRequestError && cause.code === "invalid_allocation") {
    return cause.message;
  }
  return "We couldn't add this property. Your details are still here; please try again.";
}

export function PropertyRegistration() {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const draftKey = `property-registration-draft:${workspace?.id ?? "unselected"}`;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<RegisterPropertyInput>(() => ({
    registrationKey: crypto.randomUUID(),
    details: emptyDetails,
    allocation: emptyAllocation,
    mortgage: emptyMortgage,
  }));
  const [mortgageAnswered, setMortgageAnswered] = useState(false);
  const [error, setError] = useState("");
  const { data: owners = [] } = useQuery({
    queryKey: ["property-owners", workspaceId],
    queryFn: () => listOwners(workspaceId!),
    enabled: !!workspaceId && workspace?.role !== "restricted_access",
    staleTime: 30_000,
  });
  const currentUserOwner = owners.find((owner) => owner.isCurrentUser);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(draftKey);
      if (saved) {
        const draft = JSON.parse(saved) as {
          input: RegisterPropertyInput;
          step: number;
          mortgageAnswered: boolean;
        };
        queueMicrotask(() => {
          setInput(draft.input);
          setStep(draft.step);
          setMortgageAnswered(draft.mortgageAnswered);
        });
      }
    } catch {
      /* Invalid draft is discarded. */
    }
  }, [draftKey]);
  useEffect(() => {
    sessionStorage.setItem(
      draftKey,
      JSON.stringify({ input, step, mortgageAnswered }),
    );
  }, [draftKey, input, step, mortgageAnswered]);
  useEffect(() => {
    if (
      !currentUserOwner ||
      !input.allocation.choice ||
      input.allocation.choice === "company"
    )
      return;
    if (
      input.allocation.shares.some(
        (share) => share.ownerId === currentUserOwner.id,
      )
    )
      return;
    queueMicrotask(() =>
      setInput((current) => {
        if (
          current.allocation.shares.some(
            (share) => share.ownerId === currentUserOwner.id,
          )
        )
          return current;
        return {
          ...current,
          allocation: {
            ...current.allocation,
            shares:
              current.allocation.choice === "joint"
                ? [
                    { ownerId: currentUserOwner.id, percentage: "50" },
                    { ownerId: "", percentage: "50" },
                  ]
                : [{ ownerId: currentUserOwner.id, percentage: "100" }],
          },
        };
      }),
    );
  }, [currentUserOwner, input.allocation]);
  const create = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: (input: Parameters<typeof registerProperty>[1]) =>
      registerProperty(workspaceId!, input),
    onSuccess: async ({ id }) => {
      sessionStorage.removeItem(draftKey);
      await queryClient.invalidateQueries({
        queryKey: ["properties", workspaceId],
      });
      router.push(`/properties/${id}?created=1`);
    },
  });
  const update = <K extends keyof RegisterPropertyInput>(
    key: K,
    value: RegisterPropertyInput[K],
  ) => setInput((previous) => ({ ...previous, [key]: value }));
  const validateStep = (targetStep = step) => {
    if (targetStep === 0) return detailsValidationMessage(input.details);
    if (targetStep === 1) {
      const { allocation } = input;
      if (!allocation.choice) return "Choose how the property is owned.";
      if (!allocation.effectiveFrom || allocation.effectiveFrom > ukToday())
        return "Enter a valid start date that is not in the future.";
      if (
        !allocation.shares.length ||
        allocation.shares.some((share) => !share.ownerId)
      )
        return "Select every owner before continuing.";
      if (allocation.choice === "joint" && allocation.shares.length < 2)
        return "Select at least two owners.";
      if (
        new Set(allocation.shares.map((share) => share.ownerId)).size !==
        allocation.shares.length
      )
        return "Select each owner only once.";
      if (
        allocation.shares.some(
          (share) => (allocationUnits(share.percentage) || 0) <= 0,
        ) ||
        allocation.shares.reduce(
          (sum, share) => sum + (allocationUnits(share.percentage) || 0),
          0,
        ) !== 1000000
      )
        return "The income and expense allocation must total exactly 100%.";
    }
    if (targetStep === 2)
      return mortgageValidationMessage(input.mortgage, mortgageAnswered);
    return "";
  };
  const continueStep = () => {
    const message = validateStep();
    if (message) {
      setError(message);
      return;
    }
    setError("");
    setStep(step + 1);
  };
  if (workspace?.role === "restricted_access") {
    return (
      <main className="mx-auto max-w-4xl px-5 py-9 sm:px-8">
        <h1 className="text-xl font-medium">
          Property registration unavailable
        </h1>
        <p className="text-app-secondary mt-2 text-sm">
          Your workspace access is limited to assigned properties.
        </p>
        <Link
          href="/properties"
          className="text-app-accent mt-4 inline-block text-sm hover:underline"
        >
          View properties
        </Link>
      </main>
    );
  }
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-9 sm:px-8 lg:py-12">
      <h1 className="text-app-foreground text-[29px] font-medium tracking-tight">
        Add property
      </h1>
      <p className="text-app-secondary mt-1 text-sm">
        Register the property and its mortgage details.
      </p>
      <ol
        aria-label="Registration progress"
        className="mt-8 grid grid-cols-4 gap-2"
      >
        {steps.map((item, index) => (
          <li
            key={item}
            className="text-app-secondary flex min-w-0 items-center gap-2 text-xs"
            aria-current={index === step ? "step" : undefined}
          >
            <span
              className={`flex size-7 shrink-0 items-center justify-center rounded-full border ${index <= step ? "border-app-accent bg-app-selected text-app-accent" : "border-app-border"}`}
            >
              {index < step ? <Check className="size-4" /> : index + 1}
            </span>
            <span
              className={`hidden truncate sm:inline ${index === step ? "text-app-foreground font-medium" : ""}`}
            >
              {item}
            </span>
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={`h-px min-w-2 flex-1 ${index < step ? "bg-app-accent" : "bg-app-border"}`}
              />
            )}
          </li>
        ))}
      </ol>
      <section className="border-app-border bg-card mt-7 rounded-xl border p-5 sm:p-7">
        <h2 className="text-app-foreground mb-6 text-xl font-medium">
          {steps[step]}
        </h2>
        {step === 0 && (
          <DetailsFields
            value={input.details}
            onChange={(value) => update("details", value)}
          />
        )}
        {step === 1 && (
          <AllocationFields
            value={input.allocation}
            onChange={(value) => update("allocation", value)}
          />
        )}
        {step === 2 && (
          <MortgageFields
            value={input.mortgage}
            answered={mortgageAnswered}
            onChange={(value) => update("mortgage", value)}
            onAnswer={setMortgageAnswered}
          />
        )}
        {step === 3 && (
          <div className="space-y-6 text-sm">
            <ReviewSection heading="Property details" onEdit={() => setStep(0)}>
              <p>{input.details.name || input.details.addressLine1}</p>
              <p className="text-app-secondary">
                {[
                  input.details.addressLine1,
                  input.details.addressLine2,
                  input.details.townCity,
                  input.details.countyRegion,
                  input.details.postcode,
                  input.details.country,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              <p className="text-app-secondary mt-2">
                {title(input.details.propertyType)} ·{" "}
                {input.details.location === "uk"
                  ? title(input.details.jurisdiction || "UK")
                  : "Overseas"}
                {input.details.tenure
                  ? ` · ${title(input.details.tenure)}`
                  : ""}
              </p>
            </ReviewSection>
            <ReviewSection heading="Ownership" onEdit={() => setStep(1)}>
              <p>
                {input.allocation.choice === "personal"
                  ? "Personally owned"
                  : input.allocation.choice === "joint"
                    ? "Jointly owned"
                    : "Limited company"}
              </p>
              {input.allocation.choice === "joint" && (
                <p className="mt-2 font-medium">Income and expense split</p>
              )}
              {input.allocation.shares.map((share) => (
                <p key={share.ownerId} className="text-app-secondary">
                  {ownerName(
                    owners.find((owner) => owner.id === share.ownerId) ||
                      currentUserOwner || {
                        firstName: null,
                        middleNames: null,
                        lastName: null,
                        companyName: null,
                      },
                  )}
                  : {share.percentage}%
                </p>
              ))}
              <p className="text-app-secondary mt-2">
                {input.allocation.choice === "joint"
                  ? "Allocation"
                  : "Ownership"}{" "}
                start date: {formatUkDate(input.allocation.effectiveFrom)}
              </p>
            </ReviewSection>
            <ReviewSection heading="Mortgage" onEdit={() => setStep(2)}>
              {!input.mortgage.hasMortgage ? (
                <p>No mortgage.</p>
              ) : (
                <>
                  <p>{title(input.mortgage.repaymentType || "")}</p>
                  {input.mortgage.lender && (
                    <p className="text-app-secondary">
                      {input.mortgage.lender}
                    </p>
                  )}
                  {input.mortgage.dealEndMonth && (
                    <p className="text-app-secondary">
                      Current deal ends{" "}
                      {new Intl.DateTimeFormat("en-GB", {
                        month: "long",
                      }).format(
                        new Date(2027, input.mortgage.dealEndMonth - 1, 1),
                      )}{" "}
                      {input.mortgage.dealEndYear}
                    </p>
                  )}
                </>
              )}
            </ReviewSection>
          </div>
        )}
      </section>
      {(error || create.error) && (
        <p role="alert" className="text-destructive mt-4 text-sm">
          {error || registrationErrorMessage(create.error)}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        {step > 0 && (
          <Button
            variant="outline"
            className="mr-auto h-10 px-4"
            onClick={() => {
              setError("");
              setStep(step - 1);
            }}
          >
            Back
          </Button>
        )}
        <Button
          variant="outline"
          nativeButton={false}
          className="h-10 px-4"
          render={<Link href="/properties/portfolio" />}
          onClick={() => sessionStorage.removeItem(draftKey)}
        >
          Cancel
        </Button>
        {step < 3 ? (
          <Button
            className="h-10 px-4"
            onClick={continueStep}
            disabled={Boolean(validateStep())}
          >
            Continue
          </Button>
        ) : (
          <Button
            className="h-10 px-4"
            disabled={
              create.isPending ||
              [0, 1, 2].some((targetStep) => Boolean(validateStep(targetStep)))
            }
            onClick={() => {
              if (create.isPending) return;
              const invalidStep = [0, 1, 2].find((targetStep) =>
                validateStep(targetStep),
              );
              if (invalidStep !== undefined) {
                setStep(invalidStep);
                setError(validateStep(invalidStep));
                return;
              }
              create.mutate(input);
            }}
          >
            {create.isPending ? "Adding property…" : "Add property"}
          </Button>
        )}
      </div>
    </main>
  );
}

function ReviewSection({
  heading,
  onEdit,
  children,
}: {
  heading: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border-app-border border-b pb-5 last:border-0 last:pb-0">
      <div className="mb-2 flex justify-between">
        <h3 className="text-app-foreground font-medium">{heading}</h3>
        <button
          type="button"
          className="text-app-accent text-sm"
          onClick={onEdit}
        >
          Edit
        </button>
      </div>
      {children}
    </div>
  );
}
