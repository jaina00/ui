"use client";

import { useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { ApiRequestError } from "@/lib/api/client";
import { createWorkspaceInvitation, type WorkspaceInvitation } from "./api";

type InvitationRole = WorkspaceInvitation["role"];
const validEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export function InvitationModal({
  workspaceId,
  userId,
  initialRole,
  onClose,
}: {
  workspaceId: string;
  userId: string;
  initialRole: InvitationRole;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InvitationRole>(initialRole);
  const [touched, setTouched] = useState({
    firstName: false,
    lastName: false,
    email: false,
  });
  const touch = (field: keyof typeof touched) =>
    setTouched((current) => ({ ...current, [field]: true }));
  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const errors = {
    firstName:
      touched.firstName && !firstName.trim()
        ? "Enter a first name."
        : undefined,
    lastName:
      touched.lastName && !lastName.trim() ? "Enter a last name." : undefined,
    email: touched.email
      ? !email.trim()
        ? "Enter an email address."
        : !validEmail(email)
          ? "Enter a valid email address."
          : undefined
      : undefined,
  };
  const valid = !!firstName.trim() && !!lastName.trim() && validEmail(email);
  const mutation = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: () =>
      createWorkspaceInvitation(workspaceId, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        role,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["workspace-invitations", userId, workspaceId],
      });
      onClose();
    },
  });

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    setTouched({ firstName: true, lastName: true, email: true });
    if (!firstName.trim()) {
      firstNameRef.current?.focus();
      return;
    }
    if (!lastName.trim()) {
      lastNameRef.current?.focus();
      return;
    }
    if (!validEmail(email)) {
      emailRef.current?.focus();
      return;
    }
    void mutation.mutateAsync().catch(() => undefined);
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose();
      }}
    >
      <Dialog.Portal className="authenticated-app">
        <Dialog.Backdrop className="bg-app-foreground/35 fixed inset-0 z-50" />
        <Dialog.Popup className="border-app-border bg-card fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border p-5 shadow-sm sm:p-6">
          <Dialog.Title className="text-app-foreground text-lg font-medium">
            Add member
          </Dialog.Title>
          <Dialog.Description className="text-app-secondary mt-1 text-sm">
            Save their details and access level. No invitation email will be
            sent yet.
          </Dialog.Description>
          <form noValidate onSubmit={save} className="mt-5 space-y-4">
            <div>
              <label className="block">
                <FormFieldLabel required>First name</FormFieldLabel>
                <Input
                  ref={firstNameRef}
                  autoFocus
                  autoComplete="given-name"
                  required
                  maxLength={120}
                  value={firstName}
                  onBlur={() => touch("firstName")}
                  onChange={(event) => setFirstName(event.target.value)}
                  aria-invalid={!!errors.firstName}
                  aria-describedby={
                    errors.firstName ? "invitation-first-name-error" : undefined
                  }
                />
              </label>
              <FormFieldError id="invitation-first-name-error">
                {errors.firstName}
              </FormFieldError>
            </div>
            <div>
              <label className="block">
                <FormFieldLabel required>Last name</FormFieldLabel>
                <Input
                  ref={lastNameRef}
                  autoComplete="family-name"
                  required
                  maxLength={120}
                  value={lastName}
                  onBlur={() => touch("lastName")}
                  onChange={(event) => setLastName(event.target.value)}
                  aria-invalid={!!errors.lastName}
                  aria-describedby={
                    errors.lastName ? "invitation-last-name-error" : undefined
                  }
                />
              </label>
              <FormFieldError id="invitation-last-name-error">
                {errors.lastName}
              </FormFieldError>
            </div>
            <div>
              <label className="block">
                <FormFieldLabel required>Email address</FormFieldLabel>
                <Input
                  ref={emailRef}
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onBlur={() => touch("email")}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={!!errors.email}
                  aria-describedby={
                    errors.email ? "invitation-email-error" : undefined
                  }
                />
              </label>
              <FormFieldError id="invitation-email-error">
                {errors.email}
              </FormFieldError>
            </div>
            <label className="block">
              <FormFieldLabel required>Access level</FormFieldLabel>
              <select
                className="border-app-border bg-background text-app-foreground min-h-10 w-full rounded-lg border px-3 text-sm"
                required
                value={role}
                onChange={(event) =>
                  setRole(event.target.value as InvitationRole)
                }
              >
                <option value="full_access">Full access member</option>
                <option value="restricted_access">
                  Restricted access member
                </option>
              </select>
            </label>
            {mutation.isError && (
              <p role="alert" className="text-destructive text-sm">
                {mutation.error instanceof ApiRequestError
                  ? mutation.error.message
                  : "We could not save this invitation. Please try again."}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                className="h-10 px-4"
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-10 px-4"
                disabled={!valid || mutation.isPending}
              >
                {mutation.isPending ? "Adding…" : "Add member"}
              </Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
