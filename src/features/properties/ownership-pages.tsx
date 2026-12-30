"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Popover } from "@base-ui/react/popover";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Info,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import { OwnersPage } from "./owners-pages";
import { OwnerMtdFields } from "./owner-mtd-fields";
import {
  validateOwnerInput,
  type OwnerErrors,
  type OwnerField,
} from "./owner-validation";
import {
  allocationUnits,
  equalShares,
  formatPercentage,
  formatUkDate,
  ownerName,
} from "./property-formatting";
import {
  createOwner,
  createOwnershipStructure,
  createOwnershipVersion,
  getOwnershipStructure,
  listAllProperties,
  listOwners,
  listOwnershipStructures,
  renameOwnershipStructure,
  type ManagedOwner,
  type ManagedOwnerInput,
  type OwnershipStructure,
  type OwnershipStructureShare,
} from "./api";

const base = "/properties/ownership";
const form17 =
  "https://www.gov.uk/government/publications/income-tax-declaration-of-beneficial-interests-in-joint-property-and-income-17";
const splitColours = [
  "var(--ownership-split-indigo)",
  "var(--ownership-split-slate)",
  "var(--ownership-split-teal)",
  "var(--ownership-split-sand)",
  "var(--ownership-split-lavender)",
] as const;

function AccessMessage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-9" role="alert">
      Ownership management is unavailable for your workspace access level.
    </main>
  );
}

export function StructureShares({
  shares: inputShares,
}: {
  shares: OwnershipStructure["shares"];
}) {
  const shares = [...inputShares].sort(
    (a, b) =>
      a.ownerDisplayName.localeCompare(b.ownerDisplayName, "en-GB", {
        sensitivity: "base",
      }) || a.propertyOwnerId.localeCompare(b.propertyOwnerId),
  );
  const showDistribution = shares.length >= 2 && shares.length <= 5;
  return (
    <>
      <ul className="space-y-1 text-sm">
        {shares.map((share, index) => (
          <li
            key={share.propertyOwnerId}
            className="flex justify-between gap-4"
          >
            <span className="flex min-w-0 items-center gap-2">
              {showDistribution && (
                <span
                  aria-hidden="true"
                  data-testid="split-owner-dot"
                  className="ownership-split-dot"
                  style={{ backgroundColor: splitColours[index] }}
                />
              )}
              <span className="truncate">{share.ownerDisplayName}</span>
            </span>
            <span className="text-app-secondary shrink-0 font-semibold">
              {formatPercentage(share.incomeExpensePercentage)}%
            </span>
          </li>
        ))}
      </ul>
      {showDistribution && (
        <div
          aria-hidden="true"
          data-testid="income-expense-distribution"
          className="ownership-split-bar"
        >
          {shares.map((share, index) => (
            <span
              key={share.propertyOwnerId}
              data-testid="split-segment"
              className="ownership-split-segment"
              style={{
                width: `${share.incomeExpensePercentage}%`,
                backgroundColor: splitColours[index],
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}

export function OwnershipPage() {
  const workspace = useWorkspaceSelection();
  const params = useSearchParams();
  const ownersTab = params.get("tab") === "owners";
  const {
    data: structures = [],
    isPending,
    error,
  } = useQuery({
    queryKey: ["ownership-structures", workspace?.id],
    queryFn: () => listOwnershipStructures(workspace!.id),
    enabled:
      !!workspace && workspace.role !== "restricted_access" && !ownersTab,
  });
  if (workspace?.role === "restricted_access") return <AccessMessage />;
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-9 sm:px-8">
      <h1 className="text-app-foreground text-[29px] font-medium">Ownership</h1>
      <nav
        aria-label="Ownership tabs"
        className="border-app-border mt-6 flex gap-6 border-b text-sm"
      >
        <Link
          href={base}
          aria-current={!ownersTab ? "page" : undefined}
          className={`pb-3 ${!ownersTab ? "text-app-accent border-app-accent border-b-2 font-medium" : "text-app-secondary"}`}
        >
          Structures
        </Link>
        <Link
          href={`${base}?tab=owners`}
          aria-current={ownersTab ? "page" : undefined}
          className={`pb-3 ${ownersTab ? "text-app-accent border-app-accent border-b-2 font-medium" : "text-app-secondary"}`}
        >
          Owners
        </Link>
      </nav>
      {ownersTab ? (
        <div className="mt-6">
          <OwnersPage embedded />
        </div>
      ) : (
        <section className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-app-foreground text-xl font-medium">
              Ownership structures
            </h2>
            <Link
              href={`${base}/new`}
              className="bg-app-accent inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm text-white"
            >
              <Plus className="size-4" aria-hidden="true" />
              Create ownership structure
            </Link>
          </div>
          {isPending ? (
            <p role="status" className="mt-6">
              Loading ownership structures…
            </p>
          ) : error ? (
            <p role="alert" className="text-destructive mt-6">
              Unable to load ownership structures.
            </p>
          ) : structures.length === 0 ? (
            <div className="border-app-border mt-6 rounded-xl border p-8 text-center">
              <p>No ownership structures yet.</p>
              <p className="text-app-secondary mt-1 text-sm">
                Create a structure to record how owners share income and
                expenses.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {structures.map((structure) => (
                <article
                  key={structure.id}
                  className="border-app-border rounded-xl border p-5"
                >
                  <h3 className="font-semibold">{structure.name}</h3>
                  <div className="mt-4">
                    <p className="text-app-secondary mb-2 text-xs">
                      Income &amp; expense split
                    </p>
                    <StructureShares shares={structure.shares} />
                  </div>
                  <div className="border-app-border mt-4 flex items-center justify-between gap-3 border-t pt-4 text-sm">
                    <span className="text-app-secondary">
                      {structure.assignedPropertyCount}{" "}
                      {structure.assignedPropertyCount === 1
                        ? "property"
                        : "properties"}{" "}
                      assigned
                    </span>
                    <Link
                      href={`${base}/${structure.id}`}
                      className="text-app-accent"
                    >
                      View structure
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}

export function OwnershipDetailPage({ id }: { id: string }) {
  const workspace = useWorkspaceSelection();
  const [editing, setEditing] = useState(false);
  const { data, isPending, error } = useQuery({
    queryKey: ["ownership-structure", workspace?.id, id],
    queryFn: () => getOwnershipStructure(workspace!.id, id),
    enabled: !!workspace && workspace.role !== "restricted_access",
  });
  if (workspace?.role === "restricted_access") return <AccessMessage />;
  return (
    <main className="mx-auto max-w-4xl px-5 py-9 sm:px-8">
      <Link href={base} className="text-app-accent text-sm">
        ← Ownership
      </Link>
      {isPending ? (
        <p role="status" className="mt-6">
          Loading ownership structure…
        </p>
      ) : error || !data ? (
        <p role="alert" className="mt-6">
          Ownership structure unavailable.
        </p>
      ) : (
        <>
          <h1 className="mt-5 text-[29px] font-medium">{data.name}</h1>
          <p className="text-app-secondary mt-1 text-sm">
            {data.assignedPropertyCount}{" "}
            {data.assignedPropertyCount === 1 ? "property" : "properties"}{" "}
            currently assigned
          </p>
          {editing ? (
            <CreateOwnershipPage
              key={data.versionId}
              inline
              existing={data}
              onCancel={() => setEditing(false)}
              onUpdated={() => setEditing(false)}
            />
          ) : (
            <>
              <Button className="mt-5" onClick={() => setEditing(true)}>
                Edit ownership structure
              </Button>
              <section className="mt-7">
                <h2 className="text-lg font-medium">Latest structure shares</h2>
                <p className="text-app-secondary mt-1 text-sm">
                  Properties keep the shares from the version assigned to them.
                </p>
                <SharesTable shares={data.shares} />
              </section>
              <section className="mt-8">
                <h2 className="text-lg font-medium">Associated properties</h2>
                {!Array.isArray(data.associatedProperties) ? (
                  <p role="alert" className="text-destructive mt-3 text-sm">
                    Unable to load associated properties. Please try again.
                  </p>
                ) : data.associatedProperties.length === 0 ? (
                  <p className="text-app-secondary mt-3 text-sm">
                    No properties currently assigned
                  </p>
                ) : (
                  <ul className="border-app-border mt-3 divide-y rounded-xl border">
                    {data.associatedProperties.map((property) => (
                      <li key={property.propertyId} className="px-4 py-3">
                        <Link
                          href={`/properties/${property.propertyId}`}
                          className="text-app-accent text-sm font-medium hover:underline"
                        >
                          {[
                            property.addressLine1,
                            property.addressLine2,
                            property.townCity,
                            property.countyRegion,
                            property.postcode,
                            property.country,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </Link>
                        <p className="text-app-secondary mt-1 text-sm">
                          Effective from {formatUkDate(property.effectiveFrom)}
                        </p>
                        {property.versionId !== data.versionId && (
                          <div className="mt-3">
                            <p className="text-app-secondary text-sm">
                              Shares applied to this property
                            </p>
                            <SharesTable shares={property.shares} />
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </>
      )}
    </main>
  );
}

function SharesTable({ shares }: { shares: OwnershipStructureShare[] }) {
  return (
    <div className="border-app-border mt-3 overflow-x-auto rounded-xl border">
      <table className="w-full text-left text-sm">
        <thead className="bg-app-subtle text-app-secondary">
          <tr>
            <th className="px-4 py-3 font-semibold">Owner</th>
            <th className="px-4 py-3 font-semibold">Ownership</th>
            <th className="px-4 py-3 font-semibold">
              Income &amp; expense split
            </th>
          </tr>
        </thead>
        <tbody>
          {shares.map((share) => (
            <tr
              key={share.propertyOwnerId}
              className="border-app-border border-t"
            >
              <td className="px-4 py-3">{share.ownerDisplayName}</td>
              <td className="px-4 py-3">
                {share.ownershipPercentage === null
                  ? "—"
                  : `${formatPercentage(share.ownershipPercentage)}%`}
              </td>
              <td className="px-4 py-3">
                {formatPercentage(share.incomeExpensePercentage)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type DraftShare = {
  key: number;
  ownerId: string;
  ownership: string;
  split: string;
};
const initialShare = (): DraftShare => ({
  key: 0,
  ownerId: "",
  ownership: "",
  split: "100",
});
function total(values: string[]): number | null {
  const units = values.map(allocationUnits);
  return units.some((unit) => unit === null || unit > 1_000_000)
    ? null
    : (units as number[]).reduce((sum, unit) => sum + unit, 0);
}
function displayTotal(units: number | null): string {
  return units === null
    ? "Invalid"
    : `${formatPercentage((units / 10000).toFixed(4))}%`;
}

function sharesChanged(
  shares: DraftShare[],
  existing: OwnershipStructure,
): boolean {
  if (shares.length !== existing.shares.length) return true;
  const original = new Map(
    existing.shares.map((share) => [share.propertyOwnerId, share]),
  );
  return shares.some((share) => {
    const previous = original.get(share.ownerId);
    return (
      !previous ||
      allocationUnits(share.split) !==
        allocationUnits(previous.incomeExpensePercentage) ||
      (share.ownership.trim() ? allocationUnits(share.ownership) : null) !==
        (previous.ownershipPercentage === null
          ? null
          : allocationUnits(previous.ownershipPercentage))
    );
  });
}

function OwnerPicker({
  index,
  value,
  owners,
  selected,
  onChange,
  onCreate,
  onBlur,
  invalid = false,
}: {
  index: number;
  value: string;
  owners: ManagedOwner[];
  selected: Set<string>;
  onChange: (id: string) => void;
  onCreate: () => void;
  onBlur?: () => void;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(
    null,
  );
  const current = owners.find((owner) => owner.id === value);
  const available = owners.filter(
    (owner) =>
      (!selected.has(owner.id) || owner.id === value) &&
      `${ownerName(owner)} ${owner.ownerType}`
        .toLocaleLowerCase("en-GB")
        .includes(search.toLocaleLowerCase("en-GB")),
  );
  return (
    <Popover.Root
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setSearch("");
      }}
    >
      <Popover.Trigger
        type="button"
        aria-label={`Owner ${index + 1}`}
        aria-required="true"
        aria-invalid={invalid}
        aria-describedby={
          invalid ? `structure-owner-${index}-error` : undefined
        }
        onBlur={onBlur}
        onClick={(event) =>
          setPortalContainer(
            event.currentTarget.closest<HTMLElement>(".authenticated-app"),
          )
        }
        className="border-app-border bg-card text-app-foreground focus-visible:outline-app-accent aria-invalid:border-destructive flex h-10 w-full items-center justify-between gap-2 rounded-lg border px-3 text-left text-sm focus-visible:outline-2"
      >
        <span className={current ? "truncate" : "text-app-secondary truncate"}>
          {current ? ownerName(current) : "Select owner"}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="text-app-secondary size-4 shrink-0"
        />
      </Popover.Trigger>
      <Popover.Portal container={portalContainer ?? undefined}>
        <Popover.Positioner
          side="bottom"
          align="start"
          sideOffset={4}
          className="z-50"
        >
          <Popover.Popup className="border-app-border bg-card text-app-foreground w-[var(--anchor-width)] max-w-[calc(100vw-2rem)] rounded-lg border p-2 shadow-sm outline-none">
            <Popover.Title className="sr-only">Select owner</Popover.Title>
            <Input
              autoFocus
              className="border-app-border bg-card shadow-none"
              aria-label={`Search owners for row ${index + 1}`}
              placeholder="Search owners"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div
              className="mt-2 max-h-52 overflow-y-auto"
              aria-label="Available owners"
            >
              {available.length ? (
                available.map((owner) => (
                  <button
                    key={owner.id}
                    type="button"
                    aria-label={`${ownerName(owner)}, ${owner.ownerType === "company" ? "Company" : "Individual"}`}
                    className="hover:bg-app-subtle focus-visible:bg-app-subtle flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left text-sm"
                    onClick={() => {
                      onChange(owner.id);
                      setOpen(false);
                    }}
                  >
                    <span className="truncate">{ownerName(owner)}</span>
                    <span className="text-app-secondary shrink-0 text-xs">
                      {owner.ownerType === "company" ? "Company" : "Individual"}
                    </span>
                  </button>
                ))
              ) : (
                <p className="text-app-secondary px-2 py-3 text-sm">
                  {owners.length === 0
                    ? "No owners yet."
                    : search.trim()
                      ? "No matching owners."
                      : "No available owners."}
                </p>
              )}
            </div>
            <button
              type="button"
              className="border-app-border text-app-accent hover:bg-app-subtle flex w-full items-center gap-2 border-t px-2 py-2 text-left text-sm font-medium"
              onClick={() => {
                setOpen(false);
                onCreate();
              }}
            >
              <Plus aria-hidden="true" className="size-4" /> Create new owner
            </button>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function PercentageTotal({
  label,
  units,
  omitted = false,
}: {
  label: string;
  units: number | null;
  omitted?: boolean;
}) {
  const valid = units === 1_000_000;
  return (
    <p
      className={`flex items-center gap-1 text-xs font-semibold ${omitted ? "text-app-secondary" : valid ? "text-success-foreground" : "text-destructive"}`}
    >
      {valid && !omitted && <Check aria-hidden="true" className="size-3.5" />}
      <span className="sr-only">{label}: </span>
      {omitted ? "Not provided" : displayTotal(units)}
    </p>
  );
}

function CreateOwnerDialog({
  workspaceId,
  onCreated,
  onClose,
}: {
  workspaceId: string;
  onCreated: (owner: ManagedOwner) => void;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<ManagedOwnerInput>({
    ownerType: "individual",
    firstName: "",
    middleNames: "",
    lastName: "",
    companyName: "",
    mtdReportingEnabled: true,
    taxInvitationEmail: "",
  });
  const [error, setError] = useState("");
  const [touched, setTouched] = useState<Partial<Record<OwnerField, boolean>>>(
    {},
  );
  const validation = validateOwnerInput(draft);
  const fieldErrors: OwnerErrors = {
    ownerType: touched.ownerType ? validation.ownerType : undefined,
    firstName: touched.firstName ? validation.firstName : undefined,
    lastName: touched.lastName ? validation.lastName : undefined,
    companyName: touched.companyName ? validation.companyName : undefined,
    taxInvitationEmail: touched.taxInvitationEmail
      ? validation.taxInvitationEmail
      : undefined,
  };
  const valid = Object.keys(validation).length === 0;
  const touch = (field: OwnerField) =>
    setTouched((current) => ({ ...current, [field]: true }));
  const ownerTypeRef = useRef<HTMLSelectElement>(null);
  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);
  const companyNameRef = useRef<HTMLInputElement>(null);
  const taxEmailRef = useRef<HTMLInputElement>(null);
  const change = (field: OwnerField, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };
  const mutation = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: () => createOwner(workspaceId, draft),
    onSuccess: async (owner) => {
      await queryClient.invalidateQueries({
        queryKey: ["property-owners", workspaceId],
      });
      onCreated(owner);
    },
    onError: () => setError("We couldn't create this owner. Please try again."),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const errors = validateOwnerInput(draft);
    setTouched({
      ownerType: true,
      firstName: true,
      lastName: true,
      companyName: true,
      taxInvitationEmail: true,
    });
    if (Object.keys(errors).length) {
      if (errors.ownerType) ownerTypeRef.current?.focus();
      else if (errors.firstName) firstNameRef.current?.focus();
      else if (errors.lastName) lastNameRef.current?.focus();
      else if (errors.taxInvitationEmail) taxEmailRef.current?.focus();
      else companyNameRef.current?.focus();
      return;
    }
    setError("");
    mutation.mutate();
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !mutation.isPending) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-owner-title"
        className="bg-background w-full max-w-md rounded-xl p-6 shadow-lg"
      >
        <h2 id="create-owner-title" className="text-xl font-medium">
          Create new owner
        </h2>
        <form noValidate onSubmit={submit} className="mt-5 space-y-4">
          <div>
            <label className="block">
              <FormFieldLabel required>Owner type</FormFieldLabel>
              <select
                ref={ownerTypeRef}
                required
                aria-invalid={!!fieldErrors.ownerType}
                aria-describedby={
                  fieldErrors.ownerType ? "modal-owner-type-error" : undefined
                }
                className="border-app-border aria-invalid:border-destructive mt-1.5 h-10 w-full rounded-lg border px-3"
                value={draft.ownerType}
                onBlur={() => touch("ownerType")}
                onChange={(event) => {
                  setDraft({
                    ownerType: event.target
                      .value as ManagedOwnerInput["ownerType"],
                    firstName: "",
                    middleNames: "",
                    lastName: "",
                    companyName: "",
                    mtdReportingEnabled: event.target.value === "individual",
                    taxInvitationEmail: "",
                  });
                  setTouched({});
                }}
              >
                <option value="individual">Individual</option>
                <option value="company">Limited company</option>
              </select>
            </label>
            <FormFieldError id="modal-owner-type-error">
              {fieldErrors.ownerType}
            </FormFieldError>
          </div>
          {draft.ownerType === "individual" ? (
            <>
              <div>
                <label className="block">
                  <FormFieldLabel required>First name</FormFieldLabel>
                  <Input
                    ref={firstNameRef}
                    autoFocus
                    className="mt-1.5"
                    required
                    aria-invalid={!!fieldErrors.firstName}
                    aria-describedby={
                      fieldErrors.firstName
                        ? "modal-first-name-error"
                        : undefined
                    }
                    value={draft.firstName || ""}
                    onBlur={() => touch("firstName")}
                    onChange={(event) =>
                      change("firstName", event.target.value)
                    }
                  />
                </label>
                <FormFieldError id="modal-first-name-error">
                  {fieldErrors.firstName}
                </FormFieldError>
              </div>
              <label className="block">
                <FormFieldLabel optional>Middle name(s)</FormFieldLabel>
                <Input
                  className="mt-1.5"
                  value={draft.middleNames || ""}
                  onChange={(event) =>
                    setDraft({ ...draft, middleNames: event.target.value })
                  }
                />
              </label>
              <div>
                <label className="block">
                  <FormFieldLabel required>Last name</FormFieldLabel>
                  <Input
                    ref={lastNameRef}
                    className="mt-1.5"
                    required
                    aria-invalid={!!fieldErrors.lastName}
                    aria-describedby={
                      fieldErrors.lastName ? "modal-last-name-error" : undefined
                    }
                    value={draft.lastName || ""}
                    onBlur={() => touch("lastName")}
                    onChange={(event) => change("lastName", event.target.value)}
                  />
                </label>
                <FormFieldError id="modal-last-name-error">
                  {fieldErrors.lastName}
                </FormFieldError>
              </div>
            </>
          ) : (
            <div>
              <label className="block">
                <FormFieldLabel required>Company name</FormFieldLabel>
                <Input
                  ref={companyNameRef}
                  autoFocus
                  className="mt-1.5"
                  required
                  aria-invalid={!!fieldErrors.companyName}
                  aria-describedby={
                    fieldErrors.companyName
                      ? "modal-company-name-error"
                      : undefined
                  }
                  value={draft.companyName || ""}
                  onBlur={() => touch("companyName")}
                  onChange={(event) =>
                    change("companyName", event.target.value)
                  }
                />
              </label>
              <FormFieldError id="modal-company-name-error">
                {fieldErrors.companyName}
              </FormFieldError>
            </div>
          )}
          <OwnerMtdFields
            value={draft}
            accountLinked={false}
            emailError={fieldErrors.taxInvitationEmail}
            emailInputRef={taxEmailRef}
            idPrefix="modal-owner"
            onChange={(patch) =>
              setDraft((current) => ({ ...current, ...patch }))
            }
            onEmailBlur={() => touch("taxInvitationEmail")}
          />
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-10 px-4"
              disabled={mutation.isPending}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-10 px-4"
              disabled={!valid || mutation.isPending}
            >
              {mutation.isPending ? "Creating…" : "Create owner"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CreateOwnershipPage({
  inline = false,
  onCreated,
  onCancel,
  existing,
  onUpdated,
}: {
  inline?: boolean;
  onCreated?: (structure: OwnershipStructure) => void;
  onCancel?: () => void;
  existing?: OwnershipStructure;
  onUpdated?: () => void;
} = {}) {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState(existing?.name ?? "");
  const [nameTouched, setNameTouched] = useState(false);
  const [shares, setShares] = useState<DraftShare[]>(
    existing
      ? existing.shares.map((share, key) => ({
          key,
          ownerId: share.propertyOwnerId,
          ownership:
            share.ownershipPercentage === null
              ? ""
              : formatPercentage(share.ownershipPercentage),
          split: formatPercentage(share.incomeExpensePercentage),
        }))
      : [initialShare()],
  );
  const [rowTouched, setRowTouched] = useState<
    Record<number, { owner?: boolean; ownership?: boolean; split?: boolean }>
  >({});
  const touchRow = (key: number, field: "owner" | "ownership" | "split") =>
    setRowTouched((current) => ({
      ...current,
      [key]: { ...current[key], [field]: true },
    }));
  const rowError = (
    share: DraftShare,
    field: "owner" | "ownership" | "split",
  ) => {
    if (!rowTouched[share.key]?.[field]) return undefined;
    if (field === "owner")
      return share.ownerId ? undefined : "Select an owner.";
    const value = field === "split" ? share.split : share.ownership;
    if (field === "ownership" && !value.trim()) return undefined;
    const units = allocationUnits(value);
    return units === null || units > 1_000_000
      ? field === "split"
        ? "Enter a valid income and expense percentage."
        : "Enter a valid ownership percentage."
      : undefined;
  };
  const [splitCustomised, setSplitCustomised] = useState(!!existing);
  const [ownershipCustomised, setOwnershipCustomised] = useState(!!existing);
  const [nextKey, setNextKey] = useState(existing?.shares.length ?? 1);
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>([]);
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const propertyQuery = useQuery({
    queryKey: ["properties", workspaceId],
    queryFn: () => listAllProperties(workspaceId!),
    enabled: !!existing && !!workspaceId,
  });
  const associatedProperties = (propertyQuery.data?.properties ?? []).filter(
    (property) => property.currentOwnershipStructure?.id === existing?.id,
  );
  const [showOwnerDialog, setShowOwnerDialog] = useState(false);
  const [ownerTargetKey, setOwnerTargetKey] = useState<number | null>(null);
  const [guidanceOpen, setGuidanceOpen] = useState(false);
  const [error, setError] = useState("");
  const {
    data: owners = [],
    isPending: ownersPending,
    error: ownersError,
  } = useQuery({
    queryKey: ["property-owners", workspaceId],
    queryFn: () => listOwners(workspaceId!),
    enabled: !!workspaceId && workspace?.role !== "restricted_access",
  });
  const selected = new Set(
    shares.map((share) => share.ownerId).filter(Boolean),
  );
  const ownershipProvided = shares.some(
    (share) => share.ownership.trim() !== "",
  );
  const splitTotal = total(shares.map((share) => share.split));
  const ownershipTotal = ownershipProvided
    ? total(shares.map((share) => share.ownership))
    : null;
  const nameChanged = !!existing && name.trim() !== existing.name;
  const allocationChanged = !!existing && sharesChanged(shares, existing);
  const valid =
    !!name.trim() &&
    shares.every((share) => share.ownerId) &&
    selected.size === shares.length &&
    splitTotal === 1_000_000 &&
    (!ownershipProvided || ownershipTotal === 1_000_000) &&
    (!existing ||
      ((nameChanged || allocationChanged) &&
        (!allocationChanged ||
          (propertyQuery.isSuccess &&
            (selectedPropertyIds.length === 0 || !!effectiveFrom)))));
  const mutation = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: () => {
      const submittedShares = shares.map((share) => ({
        ownerId: share.ownerId,
        ownershipPercentage: ownershipProvided ? share.ownership : null,
        incomeExpensePercentage: share.split,
      }));
      return existing
        ? allocationChanged
          ? createOwnershipVersion(workspaceId!, existing.id, {
              name: nameChanged ? name.trim() : undefined,
              shares: submittedShares,
              apply: selectedPropertyIds.length
                ? { propertyIds: selectedPropertyIds, effectiveFrom }
                : undefined,
            })
          : renameOwnershipStructure(workspaceId!, existing.id, name.trim())
        : createOwnershipStructure(workspaceId!, {
            name: name.trim(),
            shares: submittedShares,
          });
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({
        queryKey: ["ownership-structures", workspaceId],
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["ownership-structure", workspaceId, existing?.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["properties", workspaceId],
        }),
        queryClient.invalidateQueries({ queryKey: ["property", workspaceId] }),
      ]);
      if (existing) onUpdated?.();
      else if (onCreated) onCreated(result as OwnershipStructure);
      else router.push(`${base}/${result.id}`);
    },
    onError: () =>
      setError(
        "We couldn't save this ownership structure. Please check the details and try again.",
      ),
  });
  const update = (key: number, patch: Partial<DraftShare>) =>
    setShares((current) =>
      current.map((share) =>
        share.key === key ? { ...share, ...patch } : share,
      ),
    );
  const openOwnerDialog = (key: number | null) => {
    setOwnerTargetKey(key);
    setShowOwnerDialog(true);
  };
  const add = () => {
    const count = shares.length + 1;
    const equal = equalShares(count);
    setShares((current) => [
      ...current.map((share, index) => ({
        ...share,
        split: splitCustomised ? share.split : equal[index],
        ownership: ownershipProvided
          ? ownershipCustomised
            ? share.ownership
            : equal[index]
          : "",
      })),
      {
        key: nextKey,
        ownerId: "",
        split: splitCustomised ? "0" : equal[count - 1],
        ownership:
          ownershipProvided && !ownershipCustomised ? equal[count - 1] : "",
      },
    ]);
    setNextKey(nextKey + 1);
  };
  const remove = (key: number) =>
    setShares((current) => {
      const remaining = current.filter((share) => share.key !== key);
      const equal = equalShares(remaining.length);
      return remaining.map((share, index) => ({
        ...share,
        split: splitCustomised ? share.split : equal[index],
        ownership: ownershipProvided
          ? ownershipCustomised
            ? share.ownership
            : equal[index]
          : "",
      }));
    });
  if (workspace?.role === "restricted_access") return <AccessMessage />;
  return (
    <div
      className={
        inline ? "w-full" : "mx-auto w-full max-w-4xl px-5 py-6 sm:px-8"
      }
    >
      {!inline && (
        <>
          <Link href={base} className="text-app-accent text-sm">
            ← Ownership
          </Link>
          <h1 className="mt-4 text-[29px] font-medium">
            Create ownership structure
          </h1>
          <p className="text-app-secondary mt-2 text-sm">
            Define who owns your properties and how rental income and expenses
            are shared.
          </p>
        </>
      )}
      <form
        noValidate
        className="mt-5 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid && !mutation.isPending) {
            setError("");
            mutation.mutate();
          } else {
            setNameTouched(true);
            setRowTouched(
              Object.fromEntries(
                shares.map((share) => [
                  share.key,
                  { owner: true, ownership: true, split: true },
                ]),
              ),
            );
            setError(
              "Choose distinct owners and make each percentage total 100%.",
            );
          }
        }}
      >
        <div>
          <label className="block">
            <FormFieldLabel required>Structure name</FormFieldLabel>
            <Input
              className="mt-1.5 h-10"
              placeholder="e.g. Husband 80% – Wife 20%"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => setNameTouched(true)}
              required
              aria-invalid={nameTouched && !name.trim()}
              aria-describedby={
                nameTouched && !name.trim() ? "structure-name-error" : undefined
              }
            />
          </label>
          <FormFieldError id="structure-name-error">
            {nameTouched && !name.trim()
              ? "Enter a structure name."
              : undefined}
          </FormFieldError>
        </div>
        <section>
          <h2 className="text-lg font-semibold">
            Owners and income &amp; expense split
          </h2>
          <p className="text-app-secondary mt-1 text-sm">
            Select owners and specify how rental income and expenses are shared
            between them.
          </p>
          <div className="border-app-border mt-3 rounded-xl border">
            <div className="bg-app-subtle text-app-secondary border-app-border hidden grid-cols-[minmax(0,1fr)_9rem_11rem_2.5rem] gap-3 border-b px-3 py-2 text-xs font-semibold sm:grid">
              <span>
                Owner
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </span>
              <span>
                Ownership %{" "}
                <span className="text-app-secondary font-normal">
                  (optional)
                </span>
              </span>
              <span>
                Income &amp; expense %
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </span>
              <span className="sr-only">Remove</span>
            </div>
            {shares.map((share, index) => (
              <div
                key={share.key}
                className="border-app-border grid grid-cols-[minmax(0,1fr)_2.5rem] gap-3 border-b px-3 py-2 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_9rem_11rem_2.5rem] sm:items-end"
              >
                <div className="min-w-0">
                  <span className="text-app-secondary mb-1 block text-xs font-semibold sm:hidden">
                    Owner
                    <span aria-hidden="true" className="text-destructive">
                      *
                    </span>
                  </span>
                  <OwnerPicker
                    index={index}
                    value={share.ownerId}
                    owners={owners}
                    selected={selected}
                    onChange={(ownerId) => update(share.key, { ownerId })}
                    onCreate={() => openOwnerDialog(share.key)}
                    onBlur={() => touchRow(share.key, "owner")}
                    invalid={!!rowError(share, "owner")}
                  />
                  <FormFieldError id={`structure-owner-${index}-error`}>
                    {rowError(share, "owner")}
                  </FormFieldError>
                </div>
                <div className="col-span-2 min-w-0 sm:col-span-1">
                  <label className="block text-sm">
                    <span className="text-app-secondary mb-1 block text-xs font-semibold sm:hidden">
                      Ownership %{" "}
                      <span className="font-normal">(optional)</span>
                    </span>
                    <span className="relative block">
                      <Input
                        aria-label={`Ownership percentage ${index + 1}`}
                        className="h-10 pr-8"
                        type="number"
                        min="0"
                        max="100"
                        step="0.0001"
                        value={share.ownership}
                        onBlur={() => touchRow(share.key, "ownership")}
                        aria-invalid={!!rowError(share, "ownership")}
                        aria-describedby={
                          rowError(share, "ownership")
                            ? `structure-ownership-${index}-error`
                            : undefined
                        }
                        onChange={(event) => {
                          setOwnershipCustomised(true);
                          update(share.key, { ownership: event.target.value });
                        }}
                        placeholder="—"
                      />
                      <span
                        aria-hidden="true"
                        className="text-app-secondary pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
                      >
                        %
                      </span>
                    </span>
                  </label>
                  <FormFieldError id={`structure-ownership-${index}-error`}>
                    {rowError(share, "ownership")}
                  </FormFieldError>
                </div>
                <div className="col-span-2 min-w-0 sm:col-span-1">
                  <label className="block text-sm">
                    <span className="text-app-secondary mb-1 block text-xs font-semibold sm:hidden">
                      Income &amp; expense %
                      <span aria-hidden="true" className="text-destructive">
                        *
                      </span>
                    </span>
                    <span className="relative block">
                      <Input
                        aria-label={`Income and expense percentage ${index + 1}`}
                        className="h-10 pr-8"
                        type="number"
                        min="0"
                        max="100"
                        step="0.0001"
                        value={share.split}
                        onBlur={() => touchRow(share.key, "split")}
                        aria-invalid={!!rowError(share, "split")}
                        aria-describedby={
                          rowError(share, "split")
                            ? `structure-split-${index}-error`
                            : undefined
                        }
                        onChange={(event) => {
                          setSplitCustomised(true);
                          update(share.key, { split: event.target.value });
                        }}
                        required
                      />
                      <span
                        aria-hidden="true"
                        className="text-app-secondary pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
                      >
                        %
                      </span>
                    </span>
                  </label>
                  <FormFieldError id={`structure-split-${index}-error`}>
                    {rowError(share, "split")}
                  </FormFieldError>
                </div>
                {shares.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Remove owner ${index + 1}`}
                    className="text-app-secondary hover:text-destructive row-start-1 flex size-10 items-center justify-center sm:row-auto"
                    onClick={() => remove(share.key)}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                ) : (
                  <span aria-hidden="true" className="hidden sm:block" />
                )}
              </div>
            ))}
            <div className="bg-app-subtle grid gap-2 rounded-b-xl px-3 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_9rem_11rem_2.5rem] sm:gap-3">
              <span className="text-app-secondary text-xs font-semibold">
                Totals
              </span>
              <PercentageTotal
                label="Ownership total"
                units={ownershipTotal}
                omitted={!ownershipProvided}
              />
              <PercentageTotal
                label="Income & expense split total"
                units={splitTotal}
              />
            </div>
          </div>
          {ownersPending && (
            <p role="status" className="text-app-secondary mt-2 text-sm">
              Loading owners…
            </p>
          )}
          {ownersError && (
            <p role="alert" className="text-destructive mt-2 text-sm">
              Unable to load owners.
            </p>
          )}
          <div className="mt-2 flex flex-col items-start gap-1">
            <button
              type="button"
              className="text-app-accent inline-flex min-h-10 items-center gap-1 text-sm"
              onClick={add}
            >
              <Plus aria-hidden="true" className="size-4" />
              Split with another owner
            </button>
            <button
              type="button"
              className="min-h-8 text-left text-sm"
              onClick={() => openOwnerDialog(null)}
            >
              <span className="text-app-secondary">Owner not listed?</span>{" "}
              <span className="text-app-accent font-semibold">
                Create new owner
              </span>
            </button>
          </div>
          <p className="text-app-secondary mt-2 text-xs">
            Income and expense percentages must total 100%.
          </p>
        </section>
        <section className="text-sm">
          <button
            type="button"
            className="text-app-secondary hover:text-app-foreground inline-flex items-center gap-2 text-sm font-medium"
            aria-expanded={guidanceOpen}
            aria-controls="ownership-guidance-content"
            onClick={() => setGuidanceOpen(!guidanceOpen)}
          >
            <Info aria-hidden="true" className="size-4" />
            Understanding ownership and income splits
            <ChevronRight
              aria-hidden="true"
              className={`size-4 transition-transform ${guidanceOpen ? "rotate-90" : ""}`}
            />
          </button>
          {guidanceOpen && (
            <div id="ownership-guidance-content" className="mt-3 space-y-3">
              <p>
                RealBalance uses the income and expense split percentages to
                allocate rental income and expenses for tax calculations and
                reporting. Ownership percentages are recorded for reference
                only.
              </p>
              <h3 className="font-medium">
                Illustrative example: Husband and wife
              </h3>
              <table className="w-full max-w-md text-left text-sm">
                <thead className="text-app-secondary">
                  <tr>
                    <th className="py-1 font-semibold">Owner</th>
                    <th className="py-1 text-right font-semibold">Ownership</th>
                    <th className="py-1 text-right font-semibold">
                      Income &amp; expenses
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-1">Husband</td>
                    <td className="py-1 text-right">80%</td>
                    <td className="py-1 text-right">80%</td>
                  </tr>
                  <tr>
                    <td className="py-1">Wife</td>
                    <td className="py-1 text-right">20%</td>
                    <td className="py-1 text-right">20%</td>
                  </tr>
                </tbody>
              </table>
              <p>
                Assuming an allowable 80/20 tax split, £1,000 in rental income
                and £200 in expenses would be allocated as follows:
              </p>
              <table className="w-full max-w-md text-left text-sm">
                <thead className="text-app-secondary">
                  <tr>
                    <th className="py-1 font-semibold">Owner</th>
                    <th className="py-1 text-right font-semibold">Income</th>
                    <th className="py-1 text-right font-semibold">Expenses</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-1">Husband</td>
                    <td className="py-1 text-right">£800</td>
                    <td className="py-1 text-right">£160</td>
                  </tr>
                  <tr>
                    <td className="py-1">Wife</td>
                    <td className="py-1 text-right">£200</td>
                    <td className="py-1 text-right">£40</td>
                  </tr>
                </tbody>
              </table>
              <p className="text-app-secondary text-xs">
                This example is for illustrative purposes only and does not
                constitute tax or legal advice. Your income and expense
                allocation must reflect your circumstances and comply with
                applicable HMRC rules.
              </p>
            </div>
          )}
          <p className="text-app-secondary mt-2 text-[13px]">
            Further information on unequal income splits for married couples and
            civil partners is available in{" "}
            <a
              href={form17}
              target="_blank"
              rel="noopener noreferrer"
              className="text-app-accent underline"
            >
              HMRC&apos;s Form 17 guidance
            </a>
            .
          </p>
        </section>
        {existing && allocationChanged && (
          <section className="space-y-3">
            <h3 className="text-base font-semibold">Apply to properties</h3>
            <p className="text-app-secondary text-sm">
              Select the properties that should use these changes. None are
              selected automatically.
            </p>
            {propertyQuery.isPending ? (
              <p role="status" className="text-app-secondary text-sm">
                Loading associated properties…
              </p>
            ) : propertyQuery.isError ? (
              <p role="alert" className="text-destructive text-sm">
                Unable to load associated properties.
              </p>
            ) : associatedProperties.length === 0 ? (
              <p className="text-app-secondary text-sm">
                No properties currently use this structure.
              </p>
            ) : (
              <div className="space-y-2">
                {associatedProperties.map((property) => (
                  <label
                    key={property.id}
                    className="flex items-center gap-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPropertyIds.includes(property.id)}
                      onChange={(event) =>
                        setSelectedPropertyIds((current) =>
                          event.target.checked
                            ? [...current, property.id]
                            : current.filter((id) => id !== property.id),
                        )
                      }
                    />
                    {property.addressLine1}
                    {property.postcode ? `, ${property.postcode}` : ""}
                  </label>
                ))}
              </div>
            )}
            {selectedPropertyIds.length > 0 && (
              <label className="block text-sm font-semibold">
                Effective date <span className="text-destructive">*</span>
                <Input
                  type="date"
                  required
                  aria-required="true"
                  className="mt-1.5 h-10 max-w-xs"
                  value={effectiveFrom}
                  onChange={(event) => setEffectiveFrom(event.target.value)}
                />
              </label>
            )}
          </section>
        )}
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <div className="border-app-border flex justify-end gap-3 border-t pt-4">
          {inline ? (
            <Button
              type="button"
              variant="outline"
              className="h-10 px-4"
              onClick={onCancel}
            >
              Cancel
            </Button>
          ) : (
            <Button
              variant="outline"
              nativeButton={false}
              className="h-10 px-4"
              render={<Link href={base} />}
            >
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            className="h-10 px-4"
            disabled={!valid || mutation.isPending}
          >
            {mutation.isPending
              ? "Saving…"
              : existing
                ? "Save ownership changes"
                : "Create ownership structure"}
          </Button>
        </div>
      </form>
      {showOwnerDialog && workspaceId && (
        <CreateOwnerDialog
          workspaceId={workspaceId}
          onClose={() => {
            setShowOwnerDialog(false);
            setOwnerTargetKey(null);
          }}
          onCreated={(owner) => {
            const target =
              shares.find(
                (share) => share.key === ownerTargetKey && !share.ownerId,
              ) ??
              (ownerTargetKey === null
                ? shares.find((share) => !share.ownerId)
                : undefined);
            if (target) update(target.key, { ownerId: owner.id });
            else {
              const count = shares.length + 1;
              const equal = equalShares(count);
              setShares((current) => [
                ...current.map((share, index) => ({
                  ...share,
                  split: splitCustomised ? share.split : equal[index],
                  ownership: ownershipProvided
                    ? ownershipCustomised
                      ? share.ownership
                      : equal[index]
                    : "",
                })),
                {
                  key: nextKey,
                  ownerId: owner.id,
                  split: splitCustomised ? "0" : equal[count - 1],
                  ownership:
                    ownershipProvided && !ownershipCustomised
                      ? equal[count - 1]
                      : "",
                },
              ]);
              setNextKey(nextKey + 1);
            }
            setShowOwnerDialog(false);
            setOwnerTargetKey(null);
          }}
        />
      )}
    </div>
  );
}
