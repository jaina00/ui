"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiRequestError } from "@/lib/api/client";
import { createWorkspaceInvitation, type WorkspaceInvitation } from "./api";

type InvitationRole = WorkspaceInvitation["role"];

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
          <form onSubmit={save} className="mt-5 space-y-4">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">First name</span>
              <Input
                autoFocus
                autoComplete="given-name"
                required
                maxLength={120}
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Last name</span>
              <Input
                autoComplete="family-name"
                required
                maxLength={120}
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Email address</span>
              <Input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Access level</span>
              <select
                className="border-app-border bg-background text-app-foreground min-h-10 w-full rounded-lg border px-3 text-sm"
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
              <Dialog.Close
                type="button"
                disabled={mutation.isPending}
                className="border-app-border text-app-foreground hover:bg-app-subtle min-h-9 rounded-lg border px-3 text-sm font-medium"
              >
                Cancel
              </Dialog.Close>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Adding…" : "Add member"}
              </Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
