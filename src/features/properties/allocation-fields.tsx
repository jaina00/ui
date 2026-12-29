"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Info, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import {
  listOwners,
  type ManagedOwner,
  type RegistrationAllocationInput,
} from "./api";

export const emptyAllocation: RegistrationAllocationInput = {
  choice: null,
  effectiveFrom: "",
  shares: [],
};

export function ukToday(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function formatUkDate(value: string): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

export function formatPercentage(value: string): string {
  return value.includes(".")
    ? value.replace(/0+$/, "").replace(/\.$/, "")
    : value;
}

export function allocationUnits(value: string): number | null {
  if (!/^(?:\d{1,3})(?:\.\d{1,4})?$/.test(value)) return null;
  const [whole, decimal = ""] = value.split(".");
  return Number(whole) * 10000 + Number(decimal.padEnd(4, "0"));
}

export function equalShares(count: number): string[] {
  if (count < 1) return [];
  const base = Math.floor(10000 / count);
  const remainder = 10000 - base * count;
  return Array.from({ length: count }, (_, index) => {
    const units = base + (index >= count - remainder ? 1 : 0);
    return (units / 100).toFixed(2).replace(/\.?0+$/, "");
  });
}

export function ownerName(
  owner: Pick<
    ManagedOwner,
    "firstName" | "middleNames" | "lastName" | "companyName"
  >,
): string {
  return (
    owner.companyName ||
    [owner.firstName, owner.middleNames, owner.lastName]
      .filter(Boolean)
      .join(" ")
  );
}

export function AllocationFields({
  value,
  onChange,
}: {
  value: RegistrationAllocationInput;
  onChange: (value: RegistrationAllocationInput) => void;
}) {
  const workspaceId = useWorkspaceSelection()?.id;
  const [ownerSearch, setOwnerSearch] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (field: string) =>
    setTouched((current) => ({ ...current, [field]: true }));
  const { data: owners = [], refetch } = useQuery({
    queryKey: ["property-owners", workspaceId],
    queryFn: () => listOwners(workspaceId!),
    enabled: !!workspaceId,
    staleTime: 30_000,
  });
  const currentUserOwner = owners.find((owner) => owner.isCurrentUser);
  const defaultPercentages = equalShares(value.shares.length);
  const choice = (next: RegistrationAllocationInput["choice"]) => {
    if (!next) return;
    setOwnerSearch("");
    setTouched({});
    if (next === "personal")
      onChange({
        ...value,
        choice: next,
        shares: currentUserOwner
          ? [{ ownerId: currentUserOwner.id, percentage: "100" }]
          : [],
      });
    if (next === "joint")
      onChange({
        ...value,
        choice: next,
        shares: currentUserOwner
          ? [
              { ownerId: currentUserOwner.id, percentage: "50" },
              { ownerId: "", percentage: "50" },
            ]
          : [],
      });
    if (next === "company")
      onChange({
        ...value,
        choice: next,
        shares: [{ ownerId: "", percentage: "100" }],
      });
  };
  const add = () => {
    const shares = [...value.shares, { ownerId: "", percentage: "0" }];
    const customised = value.shares.some(
      (share, index) =>
        allocationUnits(share.percentage) !==
        allocationUnits(defaultPercentages[index]),
    );
    const percentages = equalShares(shares.length);
    onChange({
      ...value,
      shares: customised
        ? shares
        : shares.map((share, index) => ({
            ...share,
            percentage: percentages[index],
          })),
    });
  };
  const remove = (index: number) => {
    const shares = value.shares.filter((_, at) => at !== index);
    const isDefaultSplit = value.shares.every(
      (share, at) =>
        allocationUnits(share.percentage) ===
        allocationUnits(defaultPercentages[at]),
    );
    const percentages = equalShares(shares.length);
    onChange({
      ...value,
      shares: isDefaultSplit
        ? shares.map((share, at) => ({
            ...share,
            percentage: percentages[at],
          }))
        : shares,
    });
  };
  const updateShare = (
    index: number,
    patch: Partial<RegistrationAllocationInput["shares"][number]>,
  ) => {
    if (
      patch.ownerId &&
      value.shares.some(
        (share, current) =>
          current !== index && share.ownerId === patch.ownerId,
      )
    )
      return;
    const shares = value.shares.map((share, current) =>
      current === index ? { ...share, ...patch } : share,
    );
    if (patch.percentage !== undefined && shares.length === 2) {
      const units = allocationUnits(patch.percentage);
      if (units !== null && units <= 1000000)
        shares[1 - index] = {
          ...shares[1 - index],
          percentage: ((1000000 - units) / 10000).toString(),
        };
    }
    onChange({ ...value, shares });
  };
  const total = value.shares.reduce<number | null>((sum, share) => {
    const units = allocationUnits(share.percentage);
    return sum === null || units === null ? null : sum + units;
  }, 0);
  const equal =
    value.shares.length > 1 &&
    value.shares.every(
      (share, index) =>
        allocationUnits(share.percentage) ===
        allocationUnits(defaultPercentages[index]),
    );
  const availableOwners = owners.filter((owner) =>
    ownerName(owner)
      .toLocaleLowerCase("en-GB")
      .includes(ownerSearch.toLocaleLowerCase("en-GB")),
  );
  return (
    <div className="space-y-6">
      <fieldset
        onBlur={() => touch("choice")}
        aria-describedby={
          touched.choice && !value.choice ? "ownership-choice-error" : undefined
        }
      >
        <legend className="text-app-foreground text-sm font-semibold">
          <FormFieldLabel required>How is the property owned?</FormFieldLabel>
        </legend>
        <div className="mt-3 space-y-2">
          {(
            [
              [
                "personal",
                "I own it personally",
                "I am the sole owner of the property.",
              ],
              [
                "joint",
                "I own it jointly",
                "I own the property with one or more other people.",
              ],
              [
                "company",
                "It is owned by a limited company",
                "The property is owned through a limited company.",
              ],
            ] as const
          ).map(([id, title, description]) => (
            <label
              key={id}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 ${value.choice === id ? "border-app-accent bg-app-selected" : "border-app-border bg-card"}`}
            >
              <input
                type="radio"
                name="ownership-choice"
                required
                className="accent-app-accent size-4"
                checked={value.choice === id}
                onChange={() => choice(id)}
              />
              <span>
                <span className="text-app-foreground block text-sm font-medium">
                  {title}
                </span>
                <span className="text-app-secondary text-xs">
                  {description}
                </span>
              </span>
            </label>
          ))}
        </div>
        <FormFieldError id="ownership-choice-error">
          {touched.choice && !value.choice
            ? "Choose how the property is owned."
            : undefined}
        </FormFieldError>
      </fieldset>
      {value.choice === "company" && (
        <div
          role="note"
          className="text-app-foreground border-warning-border bg-warning-surface flex gap-3 rounded-lg border p-4 text-sm"
        >
          <TriangleAlert
            aria-hidden="true"
            className="text-warning-foreground mt-0.5 size-4 shrink-0"
          />
          <div>
            <p className="font-medium">Limited company tax reporting</p>
            <p className="mt-1">
              Company-owned properties are not subject to MTD for Income Tax.
              Corporation Tax returns and annual accounts filing are not
              currently supported by RealBalance.
            </p>
            <p className="mt-2">
              You can still manage your properties, tenancies, compliance,
              rental income and expenses.
            </p>
          </div>
        </div>
      )}
      {(value.choice === "personal" || value.choice === "joint") &&
        !currentUserOwner && (
          <div className="border-app-border bg-app-subtle rounded-lg border p-4 text-sm">
            <p>Set up your owner identity to continue.</p>
            <Link
              className="text-app-accent mt-2 inline-block underline"
              href="/properties/owners/personal/new?returnTo=/properties/new"
            >
              Set up your owner identity
            </Link>
            <button
              type="button"
              className="text-app-accent ml-4 underline"
              onClick={() => {
                void refetch();
              }}
            >
              I’ve set it up
            </button>
          </div>
        )}
      {value.choice === "joint" && currentUserOwner && (
        <div className="space-y-3">
          <div>
            <h3 className="text-app-foreground text-sm font-medium">
              Income and expense split
            </h3>
            <p className="text-app-secondary text-xs">
              How is rental income and expenditure shared for tax purposes?
            </p>
          </div>
          {value.shares.map((share, index) => (
            <div
              key={index}
              className="grid grid-cols-[1fr_7rem_auto] items-end gap-3"
            >
              <div>
                <label className="block text-sm">
                  <FormFieldLabel required>Owner</FormFieldLabel>
                  {index === 0 ? (
                    <span className="border-app-border mt-1.5 block rounded-lg border px-3 py-2">
                      {ownerName(currentUserOwner)}
                    </span>
                  ) : (
                    <select
                      aria-label={`Owner ${index + 1}`}
                      className="border-app-border aria-invalid:border-destructive mt-1.5 h-10 w-full rounded-lg border px-3"
                      required
                      aria-invalid={
                        !!touched[`owner-${index}`] && !share.ownerId
                      }
                      aria-describedby={
                        touched[`owner-${index}`] && !share.ownerId
                          ? `allocation-owner-${index}-error`
                          : undefined
                      }
                      onBlur={() => touch(`owner-${index}`)}
                      value={share.ownerId}
                      onChange={(event) =>
                        updateShare(index, { ownerId: event.target.value })
                      }
                    >
                      <option value="">Select an owner</option>
                      {owners
                        .filter(
                          (owner) =>
                            owner.ownerType === "individual" &&
                            !owner.isCurrentUser,
                        )
                        .map((owner) => (
                          <option
                            key={owner.id}
                            value={owner.id}
                            disabled={value.shares.some(
                              (item, at) =>
                                at !== index && item.ownerId === owner.id,
                            )}
                          >
                            {ownerName(owner)}
                          </option>
                        ))}
                    </select>
                  )}
                </label>
                <FormFieldError id={`allocation-owner-${index}-error`}>
                  {touched[`owner-${index}`] && !share.ownerId
                    ? "Select an owner."
                    : undefined}
                </FormFieldError>
              </div>
              <div>
                <label className="block text-sm">
                  <FormFieldLabel required>Share (%)</FormFieldLabel>
                  <Input
                    className="mt-1.5"
                    aria-label="Share (%)"
                    inputMode="decimal"
                    required
                    aria-invalid={
                      !!touched[`percentage-${index}`] &&
                      (allocationUnits(share.percentage) ?? 0) <= 0
                    }
                    aria-describedby={
                      touched[`percentage-${index}`] &&
                      (allocationUnits(share.percentage) ?? 0) <= 0
                        ? `allocation-percentage-${index}-error`
                        : undefined
                    }
                    onBlur={() => touch(`percentage-${index}`)}
                    value={share.percentage}
                    onChange={(event) =>
                      updateShare(index, { percentage: event.target.value })
                    }
                  />
                </label>
                <FormFieldError id={`allocation-percentage-${index}-error`}>
                  {touched[`percentage-${index}`] &&
                  (allocationUnits(share.percentage) ?? 0) <= 0
                    ? "Enter a valid share greater than 0%."
                    : undefined}
                </FormFieldError>
              </div>
              {index > 1 ? (
                <button
                  type="button"
                  aria-label={`Remove owner ${index + 1}`}
                  title={`Remove owner ${index + 1}`}
                  className="text-app-secondary hover:text-app-foreground focus-visible:outline-app-accent mb-1 flex size-10 items-center justify-center rounded-lg focus-visible:outline-2"
                  onClick={() => remove(index)}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </button>
              ) : (
                <span />
              )}
            </div>
          ))}
          <button
            type="button"
            className="text-app-accent inline-flex items-center gap-1 text-sm"
            onClick={add}
          >
            <Plus className="size-4" /> Split with another owner
          </button>
          <p className="text-app-secondary text-xs">
            Owner not listed?{" "}
            <Link
              className="text-app-accent underline"
              href="/properties/owners/new?returnTo=/properties/new"
            >
              Create new owner
            </Link>
            .
          </p>
          <p className="text-sm font-semibold">
            Total allocation:{" "}
            <strong>{total === null ? "Invalid" : `${total / 10000}%`}</strong>
          </p>
          <FormFieldError id="allocation-total-error">
            {Object.keys(touched).some((field) =>
              field.startsWith("percentage-"),
            ) && total !== 1_000_000
              ? "The allocation must total 100%."
              : undefined}
          </FormFieldError>
          <p className="bg-app-subtle text-app-secondary flex gap-2 rounded-lg p-3 text-xs">
            <Info className="size-4 shrink-0" />
            {equal ? (
              "Rental income is generally split equally between married couples and civil partners living together."
            ) : (
              <>
                Check that these percentages reflect your tax reporting
                arrangements, including{" "}
                <a
                  className="text-app-accent underline"
                  href="https://www.gov.uk/government/publications/income-tax-declaration-of-beneficial-interests-in-joint-property-and-income-17"
                  target="_blank"
                  rel="noreferrer"
                >
                  Form 17
                </a>{" "}
                where applicable.
              </>
            )}
          </p>
        </div>
      )}
      {value.choice === "company" && (
        <div>
          <Input
            aria-label="Search available companies"
            className="mb-3"
            placeholder="Search companies"
            value={ownerSearch}
            onChange={(event) => setOwnerSearch(event.target.value)}
          />
          <div>
            <label className="block text-sm">
              <FormFieldLabel required>Company</FormFieldLabel>
              <select
                className="border-app-border aria-invalid:border-destructive mt-1.5 h-10 w-full rounded-lg border px-3"
                required
                aria-invalid={!!touched.company && !value.shares[0]?.ownerId}
                aria-describedby={
                  touched.company && !value.shares[0]?.ownerId
                    ? "company-owner-error"
                    : undefined
                }
                onBlur={() => touch("company")}
                value={value.shares[0]?.ownerId || ""}
                onChange={(event) =>
                  onChange({
                    ...value,
                    shares: [
                      { ownerId: event.target.value, percentage: "100" },
                    ],
                  })
                }
              >
                <option value="">Select a company</option>
                {owners
                  .filter(
                    (owner) =>
                      owner.id === value.shares[0]?.ownerId ||
                      availableOwners.some(
                        (available) => available.id === owner.id,
                      ),
                  )
                  .filter((owner) => owner.ownerType === "company")
                  .map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {ownerName(owner)}
                    </option>
                  ))}
              </select>
            </label>
            <FormFieldError id="company-owner-error">
              {touched.company && !value.shares[0]?.ownerId
                ? "Select a company."
                : undefined}
            </FormFieldError>
          </div>
          <p className="text-app-secondary mt-2 text-xs">
            Can’t find the company?{" "}
            <Link
              className="text-app-accent underline"
              href="/properties/owners?returnTo=/properties/new"
            >
              Add it in Owners
            </Link>
            .
          </p>
        </div>
      )}
      {value.choice && (
        <div>
          <label className="block text-sm font-semibold">
            <FormFieldLabel required>
              {value.choice === "joint"
                ? "Allocation start date"
                : "Ownership start date"}
            </FormFieldLabel>
            <span className="text-app-secondary mt-1 block text-xs font-normal">
              {value.choice === "joint"
                ? "When did this income and expense split begin?"
                : "When did the current ownership begin?"}
            </span>
            <Input
              type="date"
              className="mt-1.5 max-w-xs"
              value={value.effectiveFrom}
              max={ukToday()}
              onBlur={() => touch("effectiveFrom")}
              aria-invalid={
                !!touched.effectiveFrom &&
                (!value.effectiveFrom || value.effectiveFrom > ukToday())
              }
              aria-describedby={
                touched.effectiveFrom &&
                (!value.effectiveFrom || value.effectiveFrom > ukToday())
                  ? "effective-from-error"
                  : undefined
              }
              onChange={(event) =>
                onChange({ ...value, effectiveFrom: event.target.value })
              }
              required
            />
            {value.effectiveFrom && (
              <span className="text-app-secondary mt-1.5 block text-xs font-normal">
                {formatUkDate(value.effectiveFrom)}
              </span>
            )}
          </label>
          <FormFieldError id="effective-from-error">
            {touched.effectiveFrom &&
            (!value.effectiveFrom || value.effectiveFrom > ukToday())
              ? "Enter a valid start date that is not in the future."
              : undefined}
          </FormFieldError>
        </div>
      )}
    </div>
  );
}
