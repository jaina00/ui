"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  createOwner,
  getOwner,
  listOwners,
  updateOwner,
  type ManagedOwnerInput,
} from "./api";
import { ownerName } from "./allocation-fields";
import {
  validateOwnerInput,
  type OwnerErrors,
  type OwnerField,
} from "./owner-validation";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";

const empty: ManagedOwnerInput = {
  ownerType: "individual",
  firstName: "",
  middleNames: null,
  lastName: "",
  companyName: null,
};
const safeReturn = (path: string | null) =>
  path === "/properties/new" ? path : null;

export function OwnersPage({ embedded = false }: { embedded?: boolean }) {
  const workspaceId = useWorkspaceSelection()?.id;
  const params = useSearchParams();
  const returnTo = safeReturn(params.get("returnTo"));
  const {
    data: owners = [],
    isPending,
    error,
  } = useQuery({
    queryKey: ["property-owners", workspaceId],
    queryFn: () => listOwners(workspaceId!),
    enabled: !!workspaceId,
    staleTime: 30_000,
  });
  const [search, setSearch] = useState("");
  const [descending, setDescending] = useState(false);
  const filtered = owners
    .filter((owner) =>
      ownerName(owner)
        .toLocaleLowerCase("en-GB")
        .includes(search.toLocaleLowerCase("en-GB")),
    )
    .sort(
      (a, b) =>
        (descending ? -1 : 1) *
        ownerName(a).localeCompare(ownerName(b), "en-GB"),
    );
  const Container = embedded ? "div" : "main";
  return (
    <Container
      className={
        embedded ? "w-full" : "mx-auto w-full max-w-6xl px-5 py-9 sm:px-8"
      }
    >
      {returnTo && (
        <Link
          href={returnTo}
          className="text-app-accent mb-5 inline-flex items-center gap-2 text-sm"
        >
          <ArrowLeft className="size-4" /> Return to property registration
        </Link>
      )}
      <div className="flex items-start justify-between gap-3">
        <div>
          {!embedded && (
            <>
              <h1 className="text-app-foreground text-[29px] font-medium">
                Owners
              </h1>
              <p className="text-app-secondary mt-1 text-sm">
                Manage individuals and companies that own your properties.
              </p>
            </>
          )}
        </div>
        <Link
          className="bg-app-accent inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm text-white"
          href={`/properties/owners/new${returnTo ? "?returnTo=/properties/new" : ""}`}
        >
          <Plus className="size-4" /> Add owner
        </Link>
      </div>
      <div className="relative mt-7 max-w-md">
        <Search className="text-app-secondary absolute top-3 left-3 size-4" />
        <Input
          aria-label="Search owners"
          className="pl-9"
          placeholder="Search owners"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {isPending ? (
        <p role="status" className="mt-6">
          Loading owners…
        </p>
      ) : error ? (
        <p role="alert" className="text-destructive mt-6">
          Unable to load owners.
        </p>
      ) : filtered.length === 0 ? (
        <div className="border-app-border mt-6 rounded-xl border p-8 text-center">
          <p className="text-app-secondary">
            {owners.length ? "No matching owners." : "No owners added yet."}
          </p>
          {!owners.length && (
            <Link
              className="text-app-accent mt-2 inline-block text-sm underline"
              href="/properties/owners/new"
            >
              Add owner
            </Link>
          )}
        </div>
      ) : (
        <div className="border-app-border mt-5 overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-app-subtle text-app-secondary">
              <tr>
                <th className="px-4 py-3 font-semibold">
                  <button onClick={() => setDescending(!descending)}>
                    Name {descending ? "↓" : "↑"}
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Properties</th>
                <th className="px-4 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((owner) => (
                <tr key={owner.id} className="border-app-border border-t">
                  <td className="px-4 py-3">{ownerName(owner)}</td>
                  <td className="px-4 py-3">
                    {owner.ownerType === "company" ? "Company" : "Individual"}
                  </td>
                  <td className="px-4 py-3">{owner.propertyCount}</td>
                  <td className="px-4 py-3">
                    <Link
                      className="text-app-accent"
                      href={`/properties/owners/${owner.id}`}
                    >
                      View details
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Container>
  );
}

export function OwnerFormPage({
  currentUser = false,
  editId,
}: {
  currentUser?: boolean;
  editId?: string;
}) {
  const workspaceId = useWorkspaceSelection()?.id;
  const router = useRouter();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const returnTo = safeReturn(params.get("returnTo"));
  const { data } = useQuery({
    queryKey: ["property-owner", workspaceId, editId],
    queryFn: () => getOwner(workspaceId!, editId!),
    enabled: !!workspaceId && !!editId,
  });
  const [draft, setDraft] = useState<ManagedOwnerInput | null>(null);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState<Partial<Record<OwnerField, boolean>>>(
    {},
  );
  const touch = (field: OwnerField) =>
    setTouched((current) => ({ ...current, [field]: true }));
  const ownerTypeRef = useRef<HTMLSelectElement>(null);
  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);
  const companyNameRef = useRef<HTMLInputElement>(null);
  const value =
    draft ||
    (data
      ? {
          ownerType: data.owner.ownerType,
          firstName: data.owner.firstName,
          middleNames: data.owner.middleNames,
          lastName: data.owner.lastName,
          companyName: data.owner.companyName,
        }
      : empty);
  const validation = validateOwnerInput(value);
  const fieldErrors: OwnerErrors = {
    ownerType: touched.ownerType ? validation.ownerType : undefined,
    firstName: touched.firstName ? validation.firstName : undefined,
    lastName: touched.lastName ? validation.lastName : undefined,
    companyName: touched.companyName ? validation.companyName : undefined,
  };
  const valid = Object.keys(validation).length === 0;
  const change = (patch: Partial<ManagedOwnerInput>) =>
    setDraft({ ...value, ...patch });
  const save = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: () =>
      editId
        ? updateOwner(workspaceId!, editId, value)
        : createOwner(workspaceId!, {
            ...value,
            ownerType: currentUser ? "individual" : value.ownerType,
            associateWithUser: currentUser,
          }),
    onSuccess: async (owner) => {
      await queryClient.invalidateQueries({
        queryKey: ["property-owners", workspaceId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["property-owner", workspaceId, owner.id],
      });
      router.push(returnTo || `/properties/owners/${owner.id}`);
    },
    onError: () =>
      setError(
        "We couldn't save this owner. Your details are still here; please try again.",
      ),
  });
  const submit = () => {
    const errors = validateOwnerInput(value);
    setTouched({
      ownerType: true,
      firstName: true,
      lastName: true,
      companyName: true,
    });
    if (Object.keys(errors).length) {
      if (errors.ownerType) ownerTypeRef.current?.focus();
      else if (errors.firstName) firstNameRef.current?.focus();
      else if (errors.lastName) lastNameRef.current?.focus();
      else companyNameRef.current?.focus();
      return;
    }
    setError("");
    save.mutate();
  };
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-9 sm:px-8">
      <Link
        className="text-app-secondary inline-flex items-center gap-2 text-sm"
        href={returnTo || "/properties/ownership?tab=owners"}
      >
        <ArrowLeft className="size-4" />{" "}
        {returnTo ? "Return to property registration" : "Owners"}
      </Link>
      <h1 className="text-app-foreground mt-5 text-[29px] font-medium">
        {currentUser
          ? "Set up your owner identity"
          : editId
            ? "Edit owner"
            : "Add owner"}
      </h1>
      <p className="text-app-secondary mt-1 text-sm">
        {currentUser
          ? "Enter your name to associate yourself with this property."
          : "Add an individual or limited company."}
      </p>
      <div className="border-app-border mt-7 space-y-5 rounded-xl border p-5 sm:p-7">
        {!currentUser && !editId && (
          <div>
            <label className="block">
              <FormFieldLabel required>Owner type</FormFieldLabel>
              <select
                ref={ownerTypeRef}
                required
                aria-invalid={!!fieldErrors.ownerType}
                aria-describedby={
                  fieldErrors.ownerType ? "owner-type-error" : undefined
                }
                className="border-app-border aria-invalid:border-destructive mt-1.5 h-10 w-full rounded-lg border px-3"
                value={value.ownerType}
                onBlur={() => touch("ownerType")}
                onChange={(event) => {
                  change({
                    ownerType: event.target
                      .value as ManagedOwnerInput["ownerType"],
                    firstName: null,
                    middleNames: null,
                    lastName: null,
                    companyName: null,
                  });
                  setTouched({});
                }}
              >
                <option value="individual">Individual</option>
                <option value="company">Limited company</option>
              </select>
            </label>
            <FormFieldError id="owner-type-error">
              {fieldErrors.ownerType}
            </FormFieldError>
          </div>
        )}
        {value.ownerType === "individual" ? (
          <>
            <div>
              <label className="block">
                <FormFieldLabel required>First name</FormFieldLabel>
                <Input
                  ref={firstNameRef}
                  className="mt-1.5"
                  required
                  aria-invalid={!!fieldErrors.firstName}
                  aria-describedby={
                    fieldErrors.firstName ? "first-name-error" : undefined
                  }
                  value={value.firstName || ""}
                  onBlur={() => touch("firstName")}
                  onChange={(event) =>
                    change({ firstName: event.target.value })
                  }
                />
              </label>
              <FormFieldError id="first-name-error">
                {fieldErrors.firstName}
              </FormFieldError>
            </div>
            <label className="block">
              <FormFieldLabel optional>Middle name(s)</FormFieldLabel>
              <Input
                className="mt-1.5"
                value={value.middleNames || ""}
                onChange={(event) =>
                  change({ middleNames: event.target.value })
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
                    fieldErrors.lastName ? "last-name-error" : undefined
                  }
                  value={value.lastName || ""}
                  onBlur={() => touch("lastName")}
                  onChange={(event) => change({ lastName: event.target.value })}
                />
              </label>
              <FormFieldError id="last-name-error">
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
                className="mt-1.5"
                required
                aria-invalid={!!fieldErrors.companyName}
                aria-describedby={
                  fieldErrors.companyName ? "company-name-error" : undefined
                }
                value={value.companyName || ""}
                onBlur={() => touch("companyName")}
                onChange={(event) =>
                  change({ companyName: event.target.value })
                }
              />
            </label>
            <FormFieldError id="company-name-error">
              {fieldErrors.companyName}
            </FormFieldError>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="text-destructive mt-3 text-sm">
          {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-3">
        <Button
          variant="outline"
          nativeButton={false}
          className="h-10 px-4"
          render={
            <Link href={returnTo || "/properties/ownership?tab=owners"} />
          }
        >
          Cancel
        </Button>
        <Button
          className="h-10 px-4"
          disabled={!valid || save.isPending}
          onClick={submit}
        >
          {save.isPending ? "Saving…" : "Save owner"}
        </Button>
      </div>
    </main>
  );
}

export function OwnerDetailPage({ id }: { id: string }) {
  const workspaceId = useWorkspaceSelection()?.id;
  const { data, isPending, error } = useQuery({
    queryKey: ["property-owner", workspaceId, id],
    queryFn: () => getOwner(workspaceId!, id),
    enabled: !!workspaceId,
  });
  if (isPending)
    return (
      <main className="p-8" role="status">
        Loading owner…
      </main>
    );
  if (error || !data)
    return (
      <main className="p-8" role="alert">
        Owner not found or unavailable.
      </main>
    );
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-9 sm:px-8">
      <Link
        className="text-app-secondary text-sm"
        href="/properties/ownership?tab=owners"
      >
        ← Owners
      </Link>
      <div className="mt-5 flex justify-between">
        <div>
          <h1 className="text-app-foreground text-[29px] font-medium">
            {ownerName(data.owner)}
          </h1>
          <p className="text-app-secondary text-sm">
            {data.owner.ownerType === "company" ? "Company" : "Individual"}
          </p>
        </div>
        <Link
          className="border-app-border inline-flex min-h-10 items-center rounded-lg border px-4 text-sm"
          href={`/properties/owners/${id}/edit`}
        >
          Edit
        </Link>
      </div>
      <section className="border-app-border mt-8 rounded-xl border p-5">
        <h2 className="font-medium">Associated properties</h2>
        {data.properties.length ? (
          <ul className="mt-4 space-y-3">
            {data.properties.map((property) => (
              <li key={property.id}>
                <Link
                  className="text-app-accent"
                  href={`/properties/${property.id}`}
                >
                  {property.name || property.addressLine1}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-app-secondary mt-3 text-sm">
            No associated properties yet.
          </p>
        )}
      </section>
    </main>
  );
}
