"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  KeyRound,
  Plus,
  Trash2,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { useAuthenticatedUser } from "@/features/auth/use-authenticated-user";
import { ApiRequestError } from "@/lib/api/client";
import {
  ACTIVE_WORKSPACE_KEY,
  cancelWorkspaceInvitation,
  getWorkspace,
  listWorkspaceInvitations,
  renameWorkspace,
  type WorkspaceInvitation,
} from "./api";
import { InvitationModal } from "./invitation-modal";
import { compareWorkspacePeople } from "./membership-order";
import { MembershipRoleTag } from "./membership-role-tag";

export function WorkspaceSetup() {
  const workspaceId = useSearchParams().get("workspaceId");
  const router = useRouter();
  const queryClient = useQueryClient();
  const userQuery = useAuthenticatedUser();
  const workspaceQuery = useQuery({
    queryKey: ["workspace", userQuery.data?.id, workspaceId],
    queryFn: () => getWorkspace(workspaceId!),
    enabled: Boolean(userQuery.data && workspaceId),
    retry: false,
  });
  const [step, setStep] = useState<1 | 2>(1);
  const [editedName, setEditedName] = useState<string | null>(null);
  const [nameTouched, setNameTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [invitationRole, setInvitationRole] = useState<
    WorkspaceInvitation["role"] | null
  >(null);
  const [invitationToCancel, setInvitationToCancel] =
    useState<WorkspaceInvitation | null>(null);
  const [openedAt] = useState(() => Date.now());
  const user = userQuery.data;
  const workspace = workspaceQuery.data;
  const name = editedName ?? workspace?.name ?? "";
  const nameValid = !!name.trim() && [...name.trim()].length <= 100;
  const invitationKey = ["workspace-invitations", user?.id, workspaceId];
  const invitationsQuery = useQuery({
    queryKey: invitationKey,
    queryFn: () => listWorkspaceInvitations(workspaceId!),
    enabled: Boolean(user && workspace?.role === "owner" && step === 2),
    retry: false,
  });
  const cancelInvitation = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: (invitationId: string) =>
      cancelWorkspaceInvitation(workspaceId!, invitationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: invitationKey });
      setInvitationToCancel(null);
    },
  });
  const pendingInvitations = (invitationsQuery.data ?? [])
    .filter(
      (invitation) =>
        !invitation.acceptedAt &&
        !invitation.cancelledAt &&
        new Date(invitation.expiresAt).getTime() > openedAt,
    )
    .sort(compareWorkspacePeople);

  async function continueToMembers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !workspace || submitting.current) return;
    const trimmed = name.trim();
    if (!nameValid) {
      setNameTouched(true);
      return;
    }
    submitting.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      if (trimmed !== workspace.name) {
        const updated = await renameWorkspace(workspace.id, trimmed);
        queryClient.setQueryData(["workspace", user.id, workspace.id], updated);
        await queryClient.invalidateQueries({
          queryKey: ["workspaces", user.id],
        });
      }
      setEditedName(trimmed);
      setStep(2);
    } catch (error) {
      setSaveError(
        error instanceof ApiRequestError
          ? error.message
          : "We could not save your workspace. Please try again.",
      );
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  function goToDashboard() {
    if (
      !user ||
      !workspace ||
      submitting.current ||
      cancelInvitation.isPending ||
      invitationRole
    )
      return;
    submitting.current = true;
    setSaving(true);
    try {
      window.sessionStorage.setItem(
        `realbalance-workspace:${user.id}`,
        workspace.id,
      );
      window.sessionStorage.setItem(ACTIVE_WORKSPACE_KEY, workspace.id);
      router.replace("/home");
    } catch {
      setSaveError("We could not open your dashboard. Please try again.");
      submitting.current = false;
      setSaving(false);
    }
  }

  if (userQuery.isPending || (workspaceId && workspaceQuery.isPending)) {
    return (
      <main className="p-8" role="status">
        Loading workspace…
      </main>
    );
  }
  if (
    !workspaceId ||
    userQuery.isError ||
    workspaceQuery.isError ||
    !user ||
    !workspace ||
    workspace.role !== "owner"
  ) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <section
          className="border-app-border bg-card space-y-4 rounded-xl border p-6"
          role="alert"
        >
          <h1 className="text-xl font-medium">Unable to load your workspace</h1>
          <p className="text-app-secondary">
            Check your connection and try again.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void userQuery.refetch();
              void workspaceQuery.refetch();
            }}
          >
            Try again
          </Button>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-10 sm:px-8 sm:py-16">
      <p className="text-app-accent text-sm font-medium">RealBalance</p>
      {step === 1 && (
        <div className="mt-8">
          <h1 className="text-app-foreground text-[29px] font-medium tracking-tight sm:text-[32px]">
            Welcome to RealBalance,{" "}
            {user.first_name.replace(/^\p{L}/u, (letter) =>
              letter.toLocaleUpperCase("en-GB"),
            )}
            !
          </h1>
          <p className="text-app-secondary mt-2 text-sm">
            Your account is ready. Let&apos;s make RealBalance yours.
          </p>
        </div>
      )}
      <ol
        aria-label="Setup progress"
        className={`${step === 1 ? "mt-8" : "mt-9"} flex items-center gap-4 sm:gap-7`}
      >
        <li
          className="flex min-w-0 items-center gap-2.5"
          aria-current={step === 1 ? "step" : undefined}
        >
          <span
            className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium ${step === 1 ? "bg-app-accent text-white" : "bg-app-selected text-app-accent"}`}
          >
            {step === 2 ? <Check size={17} aria-label="Completed" /> : "1"}
          </span>
          <span
            className={`text-sm ${step === 1 ? "text-app-foreground font-medium" : "text-app-secondary"}`}
          >
            Workspace
          </span>
        </li>
        <li aria-hidden="true" className="bg-app-border h-px min-w-4 flex-1" />
        <li
          className="flex min-w-0 items-center gap-2.5"
          aria-current={step === 2 ? "step" : undefined}
        >
          <span
            className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium ${step === 2 ? "bg-app-accent text-white" : "bg-app-subtle text-app-secondary"}`}
          >
            2
          </span>
          <span
            className={`text-sm ${step === 2 ? "text-app-foreground font-medium" : "text-app-secondary"}`}
          >
            Members
          </span>
        </li>
      </ol>

      {step === 1 ? (
        <form
          noValidate
          onSubmit={(event) => void continueToMembers(event)}
          className="mt-10"
        >
          <h2 className="text-app-foreground text-xl font-medium">
            Set up your workspace
          </h2>
          <div className="mt-5 space-y-2">
            <label htmlFor="workspace-name" className="block">
              <FormFieldLabel required>Workspace name</FormFieldLabel>
            </label>
            <Input
              id="workspace-name"
              aria-label="Workspace name"
              value={name}
              onChange={(event) => {
                setEditedName(event.target.value);
                setSaveError(null);
              }}
              maxLength={100}
              required
              aria-invalid={nameTouched && !nameValid}
              aria-describedby={`workspace-name-help${nameTouched && !nameValid ? " workspace-name-error" : ""}`}
              onBlur={() => setNameTouched(true)}
              className="mt-1.5 h-12 rounded-lg text-base"
            />
            <FormFieldError id="workspace-name-error">
              {nameTouched && !nameValid
                ? "Enter a workspace name of up to 100 characters."
                : undefined}
            </FormFieldError>
            <p
              id="workspace-name-help"
              className="text-app-secondary text-[13px] leading-5"
            >
              Keep our suggested name or choose your own.
            </p>
          </div>
          <p className="text-app-secondary mt-7 max-w-xl text-sm leading-6">
            A dedicated space for your property business, where you can manage
            your properties, finances and tax affairs.
          </p>
          {saveError && (
            <p role="alert" className="text-destructive mt-6 text-sm">
              {saveError}
            </p>
          )}
          <div className="mt-9 flex justify-end">
            <Button type="submit" size="lg" disabled={!nameValid || saving}>
              {saving ? "Saving workspace…" : "Continue"}
              {!saving && <ArrowRight aria-hidden="true" size={16} />}
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-10">
          <div>
            <h1 className="text-app-foreground text-[29px] font-medium tracking-tight sm:text-[32px]">
              Add members to your workspace
            </h1>
            <p className="text-app-secondary mt-2 text-sm leading-6">
              Invite others to help manage your property business.
            </p>
          </div>
          <section aria-label="Membership options" className="mt-8">
            <div className="border-app-border flex flex-col gap-3 border-b py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span
                  className="bg-member-full-surface text-member-full-foreground flex size-8 shrink-0 items-center justify-center rounded-lg"
                  aria-hidden="true"
                >
                  <UsersRound size={17} strokeWidth={1.75} />
                </span>
                <div>
                  <h2 className="text-member-full-foreground text-sm font-medium">
                    Full access member
                  </h2>
                  <p className="text-app-secondary mt-1 text-[13px] leading-5">
                    Manage all existing and future properties.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                className="self-start sm:shrink-0"
                onClick={() => setInvitationRole("full_access")}
              >
                <Plus aria-hidden="true" size={15} />
                Add member
              </Button>
            </div>
            <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span
                  className="bg-member-restricted-surface text-member-restricted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg"
                  aria-hidden="true"
                >
                  <KeyRound size={17} strokeWidth={1.75} />
                </span>
                <div>
                  <h2 className="text-member-restricted-foreground text-sm font-medium">
                    Restricted access member
                  </h2>
                  <p className="text-app-secondary mt-1 text-[13px] leading-5">
                    Manage income and expenses for selected properties.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                className="self-start sm:shrink-0"
                onClick={() => setInvitationRole("restricted_access")}
              >
                <Plus aria-hidden="true" size={15} />
                Add member
              </Button>
            </div>
          </section>
          {invitationsQuery.isError && (
            <div role="alert" className="mt-5 text-sm">
              <p>We could not load invitations.</p>
              <Button
                type="button"
                variant="outline"
                className="mt-2"
                onClick={() => void invitationsQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          )}
          {pendingInvitations.length > 0 && (
            <section aria-label="Pending invitations" className="mt-6">
              <h2 className="text-app-foreground text-sm font-medium">
                Pending invitations
              </h2>
              <p className="text-app-secondary mt-1 text-[13px]">
                Invitation emails have not been sent.
              </p>
              <ul className="border-app-border mt-3 divide-y rounded-lg border">
                {pendingInvitations.map((invitation) => (
                  <li
                    key={invitation.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-app-foreground font-medium">
                        {invitation.firstName} {invitation.lastName}
                      </p>
                      <p className="text-app-secondary text-xs">
                        {invitation.email}
                      </p>
                    </div>
                    <MembershipRoleTag role={invitation.role} />
                    <span className="group relative inline-flex">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Cancel invitation for ${invitation.firstName} ${invitation.lastName}`}
                        aria-describedby={`cancel-invitation-tooltip-${invitation.id}`}
                        title="Cancel invitation"
                        disabled={cancelInvitation.isPending}
                        onClick={() => setInvitationToCancel(invitation)}
                      >
                        <Trash2 aria-hidden="true" size={16} />
                      </Button>
                      <span
                        id={`cancel-invitation-tooltip-${invitation.id}`}
                        role="tooltip"
                        className="bg-app-foreground pointer-events-none absolute right-0 bottom-full z-10 mb-1 rounded-md px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
                      >
                        Cancel invitation
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              {invitationToCancel && (
                <div
                  role="group"
                  aria-label="Cancel invitation confirmation"
                  className="mt-3 text-sm"
                >
                  <p>
                    Cancel invitation for {invitationToCancel.firstName}{" "}
                    {invitationToCancel.lastName}?
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={cancelInvitation.isPending}
                      onClick={() => setInvitationToCancel(null)}
                    >
                      Keep invitation
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={cancelInvitation.isPending}
                      onClick={() =>
                        cancelInvitation.mutate(invitationToCancel.id)
                      }
                    >
                      Confirm cancellation
                    </Button>
                  </div>
                </div>
              )}
            </section>
          )}
          {cancelInvitation.isError && (
            <p role="alert" className="text-destructive mt-2 text-sm">
              {cancelInvitation.error instanceof ApiRequestError
                ? cancelInvitation.error.message
                : "We could not remove this invitation. Please try again."}
            </p>
          )}
          <p className="text-app-secondary mt-6 text-[13px]">
            Adding members is optional. You can invite them anytime.
          </p>
          {saveError && (
            <p role="alert" className="text-destructive mt-5 text-sm">
              {saveError}
            </p>
          )}
          <div className="mt-9 flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSaveError(null);
                setInvitationToCancel(null);
                setStep(1);
              }}
              disabled={saving}
            >
              <ArrowLeft aria-hidden="true" size={16} /> Back
            </Button>
            <Button
              type="button"
              size="lg"
              disabled={
                saving || cancelInvitation.isPending || Boolean(invitationRole)
              }
              onClick={goToDashboard}
            >
              Go to dashboard <ArrowRight aria-hidden="true" size={16} />
            </Button>
          </div>
        </div>
      )}
      {invitationRole && (
        <InvitationModal
          key={invitationRole}
          workspaceId={workspace.id}
          userId={user.id}
          initialRole={invitationRole}
          onClose={() => setInvitationRole(null)}
        />
      )}
    </main>
  );
}
