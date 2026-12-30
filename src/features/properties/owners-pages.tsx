"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { ApiRequestError } from "@/lib/api/client";
import {
  createOwner,
  getOwner,
  listOwners,
  updateOwner,
  type ManagedOwnerInput,
} from "./api";
import { ownerName } from "./property-formatting";
import { OwnerMtdFields } from "./owner-mtd-fields";
import {
  validateOwnerInput,
  validateTaxInvitationEmail,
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
  mtdReportingEnabled: true,
  taxInvitationEmail: "",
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
  const taxEmailRef = useRef<HTMLInputElement>(null);
  const value =
    draft ||
    (data
      ? {
          ownerType: data.owner.ownerType,
          firstName: data.owner.firstName,
          middleNames: data.owner.middleNames,
          lastName: data.owner.lastName,
          companyName: data.owner.companyName,
          mtdReportingEnabled: data.owner.mtdReportingEnabled,
          taxInvitationEmail: data.owner.taxInvitationEmail,
        }
      : empty);
  const accountLinked = currentUser || data?.owner.accountLinked || false;
  const validation = validateOwnerInput(value, accountLinked);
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
    const errors = validateOwnerInput(value, accountLinked);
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
        <OwnerMtdFields
          value={value}
          accountLinked={accountLinked}
          emailError={fieldErrors.taxInvitationEmail}
          emailInputRef={taxEmailRef}
          idPrefix="owner-page"
          onChange={change}
          onEmailBlur={() => touch("taxInvitationEmail")}
        />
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
  const queryClient = useQueryClient();
  const { data, isPending, error } = useQuery({
    queryKey: ["property-owner", workspaceId, id],
    queryFn: () => getOwner(workspaceId!, id),
    enabled: !!workspaceId,
  });
  const [showInvitationDialog, setShowInvitationDialog] = useState(false);
  const [invitationEmail, setInvitationEmail] = useState("");
  const [emailTouched, setEmailTouched] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const invitationEmailError = validateTaxInvitationEmail(invitationEmail);
  const enableMtd = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: (email: string | null) => {
      if (!data || !workspaceId) throw new Error("Owner unavailable");
      const owner = data.owner;
      return updateOwner(workspaceId, id, {
        ownerType: owner.ownerType,
        firstName: owner.firstName,
        middleNames: owner.middleNames,
        lastName: owner.lastName,
        companyName: owner.companyName,
        mtdReportingEnabled: true,
        taxInvitationEmail: email,
      });
    },
    onSuccess: (owner) => {
      queryClient.setQueryData<Awaited<ReturnType<typeof getOwner>>>(
        ["property-owner", workspaceId, id],
        (current) => (current ? { ...current, owner } : current),
      );
      void queryClient.invalidateQueries({
        queryKey: ["property-owners", workspaceId],
      });
      setShowInvitationDialog(false);
    },
  });
  const closeInvitationDialog = () => {
    if (enableMtd.isPending) return;
    setShowInvitationDialog(false);
    setInvitationEmail("");
    setEmailTouched(false);
    enableMtd.reset();
  };
  const submitInvitation = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEmailTouched(true);
    if (invitationEmailError) {
      emailRef.current?.focus();
      return;
    }
    if (enableMtd.isPending) return;
    enableMtd.mutate(invitationEmail.trim());
  };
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
      {data.owner.ownerType === "individual" && (
        <section className="border-app-border mt-8 rounded-xl border p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-medium">MTD reporting</h2>
            {!data.owner.mtdReportingEnabled && (
              <Button
                type="button"
                variant="outline"
                className="h-10 px-4"
                disabled={enableMtd.isPending}
                onClick={() => {
                  enableMtd.reset();
                  if (data.owner.accountLinked) {
                    enableMtd.mutate(null);
                  } else {
                    setShowInvitationDialog(true);
                  }
                }}
              >
                {data.owner.accountLinked
                  ? enableMtd.isPending
                    ? "Enabling…"
                    : "Enable MTD reporting"
                  : "Invite for MTD reporting"}
              </Button>
            )}
          </div>
          <p className="text-app-secondary mt-2 text-sm">
            Preference:{" "}
            {data.owner.mtdReportingEnabled
              ? "Use RealBalance"
              : "Not using RealBalance for MTD"}
          </p>
          {data.owner.accountLinked ? (
            <p className="text-app-secondary mt-1 text-sm">Account linked</p>
          ) : data.owner.taxInvitationEmail ? (
            <p className="text-app-secondary mt-1 text-sm">
              Invitation pending for {data.owner.taxInvitationEmail}. Invitation
              email has not yet been sent.
            </p>
          ) : data.owner.mtdReportingEnabled ? (
            <p className="text-app-secondary mt-1 text-sm">
              No active invitation.
            </p>
          ) : null}
          {enableMtd.isError && !showInvitationDialog && (
            <p role="alert" className="text-destructive mt-2 text-sm">
              {enableMtd.error instanceof ApiRequestError
                ? enableMtd.error.message
                : "We couldn't enable MTD reporting. Please try again."}
            </p>
          )}
        </section>
      )}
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
      {showInvitationDialog && data.owner.ownerType === "individual" && (
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open) closeInvitationDialog();
          }}
        >
          <Dialog.Portal className="authenticated-app">
            <Dialog.Backdrop className="bg-app-foreground/35 fixed inset-0 z-50" />
            <Dialog.Popup className="border-app-border bg-card fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border p-5 shadow-sm sm:p-6">
              <Dialog.Title className="text-app-foreground text-lg font-medium">
                Invite for MTD reporting
              </Dialog.Title>
              <Dialog.Description className="text-app-secondary mt-1 text-sm">
                Save an invitation for this owner. No invitation email will be
                sent yet.
              </Dialog.Description>
              <form
                noValidate
                onSubmit={submitInvitation}
                className="mt-5 space-y-4"
              >
                <div>
                  <label className="block" htmlFor="owner-mtd-invitation-email">
                    <FormFieldLabel required>Email address</FormFieldLabel>
                  </label>
                  <Input
                    id="owner-mtd-invitation-email"
                    ref={emailRef}
                    autoFocus
                    type="email"
                    autoComplete="email"
                    required
                    aria-required="true"
                    aria-invalid={emailTouched && !!invitationEmailError}
                    aria-describedby={
                      emailTouched && invitationEmailError
                        ? "owner-mtd-invitation-email-error"
                        : undefined
                    }
                    className="mt-1.5"
                    placeholder="Enter owner's email address"
                    value={invitationEmail}
                    onBlur={() => setEmailTouched(true)}
                    onChange={(event) => setInvitationEmail(event.target.value)}
                  />
                  <FormFieldError id="owner-mtd-invitation-email-error">
                    {emailTouched ? invitationEmailError : undefined}
                  </FormFieldError>
                </div>
                {enableMtd.isError && (
                  <p role="alert" className="text-destructive text-sm">
                    {enableMtd.error instanceof ApiRequestError
                      ? enableMtd.error.message
                      : "We couldn't save this invitation. Please try again."}
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-4"
                    disabled={enableMtd.isPending}
                    onClick={closeInvitationDialog}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="h-10 px-4"
                    disabled={!!invitationEmailError || enableMtd.isPending}
                  >
                    {enableMtd.isPending ? "Saving…" : "Save invitation"}
                  </Button>
                </div>
              </form>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </main>
  );
}
