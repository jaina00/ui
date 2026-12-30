"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api/client";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import {
  listMortgages,
  listOwnershipStructures,
  registerProperty,
  type RegisterPropertyInput,
  type OwnershipStructure,
} from "./api";
import { formatPercentage, formatUkDate, ukToday } from "./property-formatting";
import { CreateOwnershipPage } from "./ownership-pages";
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
const newRegistrationInput = (): RegisterPropertyInput => ({
  registrationKey: crypto.randomUUID(),
  details: emptyDetails,
  assignment: { versionId: "", effectiveFrom: "" },
  mortgage: emptyMortgage,
});

export function registrationErrorMessage(cause: Error | null): string | null {
  if (!cause) return null;
  if (
    cause instanceof ApiRequestError &&
    ["invalid_assignment", "invalid_mortgage"].includes(cause.code || "")
  ) {
    return cause.message;
  }
  return "We couldn't add this property. Your details are still here; please try again.";
}

export function PropertyRegistration() {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const draftKey = workspaceId
    ? `property-registration-draft:${workspaceId}`
    : null;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [input, setInput] = useState(newRegistrationInput);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const journeyFinished = useRef(false);
  const [mortgageAnswered, setMortgageAnswered] = useState(false);
  const [creatingStructure, setCreatingStructure] = useState(false);
  const [ownershipTouched, setOwnershipTouched] = useState({
    structure: false,
    date: false,
  });
  const [error, setError] = useState("");
  const { data: structures = [] } = useQuery({
    queryKey: ["ownership-structures", workspaceId],
    queryFn: () => listOwnershipStructures(workspaceId!),
    enabled: !!workspaceId && workspace?.role !== "restricted_access",
  });
  const { data: mortgages = [] } = useQuery({
    queryKey: ["mortgages", workspaceId],
    queryFn: () => listMortgages(workspaceId!),
    enabled: !!workspaceId && workspace?.role !== "restricted_access",
  });
  const selectedStructure = structures.find(
    (structure) => structure.versionId === input.assignment.versionId,
  );
  // Next.js can preserve this page while another route is visible. A completed
  // journey must not write its reset form back to sessionStorage until reopened.
  useLayoutEffect(() => {
    journeyFinished.current = false;
  }, []);
  useEffect(() => {
    if (!draftKey) return;
    let active = true;
    let draft: {
      input: RegisterPropertyInput;
      step: number;
      mortgageAnswered: boolean;
    } | null = null;
    try {
      const saved = sessionStorage.getItem(draftKey);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          input: RegisterPropertyInput;
          step: number;
          mortgageAnswered: boolean;
        };
        if (
          parsed.input?.registrationKey &&
          parsed.input.assignment &&
          parsed.input.details &&
          parsed.input.mortgage &&
          Number.isInteger(parsed.step) &&
          parsed.step >= 0 &&
          parsed.step < steps.length
        ) {
          draft = parsed;
        } else {
          sessionStorage.removeItem(draftKey);
        }
      }
    } catch {
      sessionStorage.removeItem(draftKey);
    }
    queueMicrotask(() => {
      if (!active) return;
      setInput(draft?.input ?? newRegistrationInput());
      setStep(draft?.step ?? 0);
      setMortgageAnswered(draft?.mortgageAnswered ?? false);
      setCreatingStructure(false);
      setOwnershipTouched({ structure: false, date: false });
      setError("");
      setHydratedKey(draftKey);
    });
    return () => {
      active = false;
    };
  }, [draftKey]);
  useEffect(() => {
    if (!draftKey || hydratedKey !== draftKey || journeyFinished.current)
      return;
    sessionStorage.setItem(
      draftKey,
      JSON.stringify({ input, step, mortgageAnswered }),
    );
  }, [draftKey, hydratedKey, input, step, mortgageAnswered]);
  const finishJourney = () => {
    journeyFinished.current = true;
    if (draftKey) sessionStorage.removeItem(draftKey);
    setHydratedKey(null);
    setInput(newRegistrationInput());
    setStep(0);
    setMortgageAnswered(false);
    setCreatingStructure(false);
    setOwnershipTouched({ structure: false, date: false });
    setError("");
  };
  const create = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: (input: Parameters<typeof registerProperty>[1]) =>
      registerProperty(workspaceId!, input),
    onSuccess: async ({ id }) => {
      finishJourney();
      create.reset();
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
      if (!input.assignment.versionId) return "Choose an ownership structure.";
      if (
        !input.assignment.effectiveFrom ||
        input.assignment.effectiveFrom > ukToday()
      )
        return "Enter a valid start date that is not in the future.";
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
        Register the property, its ownership structure and any mortgage.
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
        {step === 1 &&
          (creatingStructure ? (
            <CreateOwnershipPage
              inline
              onCancel={() => setCreatingStructure(false)}
              onCreated={(structure: OwnershipStructure) => {
                update("assignment", {
                  ...input.assignment,
                  versionId: structure.versionId,
                });
                setCreatingStructure(false);
              }}
            />
          ) : (
            <div className="space-y-5">
              <label className="block text-sm font-semibold">
                Ownership structure <span className="text-destructive">*</span>
                <select
                  className="border-app-border aria-invalid:border-destructive mt-1.5 h-10 w-full rounded-lg border bg-white px-3 text-sm"
                  required
                  aria-required="true"
                  aria-invalid={
                    ownershipTouched.structure && !input.assignment.versionId
                  }
                  aria-describedby={
                    ownershipTouched.structure && !input.assignment.versionId
                      ? "ownership-structure-error"
                      : undefined
                  }
                  onBlur={() =>
                    setOwnershipTouched((current) => ({
                      ...current,
                      structure: true,
                    }))
                  }
                  value={input.assignment.versionId}
                  onChange={(event) =>
                    update("assignment", {
                      ...input.assignment,
                      versionId: event.target.value,
                    })
                  }
                >
                  <option value="">Select a structure</option>
                  {structures.map((structure) => (
                    <option key={structure.id} value={structure.versionId}>
                      {structure.name}
                    </option>
                  ))}
                </select>
              </label>
              {ownershipTouched.structure && !input.assignment.versionId && (
                <p
                  id="ownership-structure-error"
                  role="alert"
                  className="text-destructive -mt-3 text-xs"
                >
                  Choose an ownership structure.
                </p>
              )}
              <Button
                variant="outline"
                onClick={() => setCreatingStructure(true)}
              >
                Create new ownership structure
              </Button>
              <label className="block text-sm font-semibold">
                Effective ownership start date{" "}
                <span className="text-destructive">*</span>
                <input
                  type="date"
                  required
                  aria-required="true"
                  aria-invalid={
                    ownershipTouched.date &&
                    (!input.assignment.effectiveFrom ||
                      input.assignment.effectiveFrom > ukToday())
                  }
                  aria-describedby={
                    ownershipTouched.date &&
                    (!input.assignment.effectiveFrom ||
                      input.assignment.effectiveFrom > ukToday())
                      ? "ownership-date-error"
                      : undefined
                  }
                  onBlur={() =>
                    setOwnershipTouched((current) => ({
                      ...current,
                      date: true,
                    }))
                  }
                  max={ukToday()}
                  className="border-app-border aria-invalid:border-destructive mt-1.5 block h-10 rounded-lg border px-3"
                  value={input.assignment.effectiveFrom}
                  onChange={(event) =>
                    update("assignment", {
                      ...input.assignment,
                      effectiveFrom: event.target.value,
                    })
                  }
                />
              </label>
              {ownershipTouched.date &&
                (!input.assignment.effectiveFrom ||
                  input.assignment.effectiveFrom > ukToday()) && (
                  <p
                    id="ownership-date-error"
                    role="alert"
                    className="text-destructive -mt-3 text-xs"
                  >
                    Enter a valid start date that is not in the future.
                  </p>
                )}
            </div>
          ))}
        {step === 2 && (
          <MortgageFields
            value={input.mortgage}
            answered={mortgageAnswered}
            existingMortgages={mortgages}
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
              <p>{selectedStructure?.name || "Selected ownership structure"}</p>
              {selectedStructure?.shares.map((share) => (
                <p key={share.propertyOwnerId} className="text-app-secondary">
                  {share.ownerDisplayName}:{" "}
                  {formatPercentage(share.incomeExpensePercentage)}% income and
                  expenses
                </p>
              ))}
              <p className="text-app-secondary mt-2">
                Ownership start date:{" "}
                {formatUkDate(input.assignment.effectiveFrom)}
              </p>
            </ReviewSection>
            <ReviewSection heading="Mortgage" onEdit={() => setStep(2)}>
              {!input.mortgage.hasMortgage ? (
                <p>No mortgage.</p>
              ) : input.mortgage.existingMortgageId ? (
                <p>
                  Linked to existing mortgage:{" "}
                  {mortgages.find(
                    (mortgage) =>
                      mortgage.id === input.mortgage.existingMortgageId,
                  )?.properties[0]?.addressLine1 || "Selected mortgage"}
                </p>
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
                      Mortgage deal end date:{" "}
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
      {!creatingStructure && (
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
            onClick={() => {
              finishJourney();
              create.reset();
            }}
          >
            Cancel
          </Button>
          {step < 3 ? (
            <Button
              className="h-10 px-4"
              onClick={continueStep}
              disabled={creatingStructure || Boolean(validateStep())}
            >
              Continue
            </Button>
          ) : (
            <Button
              className="h-10 px-4"
              disabled={
                create.isPending ||
                [0, 1, 2].some((targetStep) =>
                  Boolean(validateStep(targetStep)),
                )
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
      )}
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
