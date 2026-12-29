"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import { useAuthenticatedUser } from "@/features/auth/use-authenticated-user";
import { listAllProperties } from "@/features/properties/api";
import { ApiRequestError } from "@/lib/api/client";
import {
  cancelWorkspaceInvitation,
  changeWorkspaceMemberRole,
  listMemberProperties,
  listWorkspaceInvitations,
  listWorkspaceMembers,
  removeWorkspaceMember,
  setMemberProperties,
  type WorkspaceMember,
  type WorkspaceInvitation,
} from "./api";
import { InvitationModal } from "./invitation-modal";
import { compareWorkspacePeople } from "./membership-order";
import { MembershipRoleTag } from "./membership-role-tag";

type MemberAction =
  | {
      kind: "role";
      workspaceId: string;
      memberId: string;
      role: "full_access" | "restricted_access";
    }
  | {
      kind: "assign";
      workspaceId: string;
      memberId: string;
      propertyIds: string[];
    }
  | { kind: "remove"; workspaceId: string; memberId: string }
  | { kind: "cancelInvitation"; workspaceId: string; invitationId: string };

const roleNames = {
  full_access: "Full access member",
  restricted_access: "Restricted access member",
} as const;

function memberName(member: WorkspaceMember) {
  return [member.firstName, member.middleNames, member.lastName]
    .filter(Boolean)
    .join(" ");
}

function accessSummary(member: WorkspaceMember) {
  if (member.role !== "restricted_access") return "All properties";
  if (member.assignedPropertyCount === 0) return "No properties assigned";
  return `${member.assignedPropertyCount} ${member.assignedPropertyCount === 1 ? "property" : "properties"} assigned`;
}

export function MembersPage() {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const userId = useAuthenticatedUser().data?.id;
  const queryClient = useQueryClient();
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<
    string[] | null
  >(null);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [invitationRole, setInvitationRole] = useState<
    WorkspaceInvitation["role"] | null
  >(null);
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(
      () => setCurrentTime(Date.now()),
      60_000,
    );
    return () => window.clearInterval(interval);
  }, []);
  const canAdminister = workspace?.role === "owner";
  const membersKey = ["workspace-members", userId, workspaceId];
  const invitationsKey = ["workspace-invitations", userId, workspaceId];
  const memberPropertiesKey = [
    "workspace-member-properties",
    userId,
    workspaceId,
    editingMemberId,
  ];

  const membersQuery = useQuery({
    queryKey: membersKey,
    queryFn: () => listWorkspaceMembers(workspaceId!),
    enabled: canAdminister && !!userId,
    retry: false,
  });
  const invitationsQuery = useQuery({
    queryKey: invitationsKey,
    queryFn: () => listWorkspaceInvitations(workspaceId!),
    enabled: canAdminister && !!userId,
    retry: false,
  });
  const propertiesQuery = useQuery({
    queryKey: ["properties", workspaceId],
    queryFn: () => listAllProperties(workspaceId!),
    enabled: canAdminister && !!editingMemberId,
    retry: false,
  });
  const memberPropertiesQuery = useQuery({
    queryKey: memberPropertiesKey,
    queryFn: () => listMemberProperties(workspaceId!, editingMemberId!),
    enabled: canAdminister && !!editingMemberId,
    retry: false,
  });

  const mutation = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: async (action: MemberAction) => {
      switch (action.kind) {
        case "role":
          return changeWorkspaceMemberRole(
            action.workspaceId,
            action.memberId,
            action.role,
          );
        case "assign":
          return setMemberProperties(
            action.workspaceId,
            action.memberId,
            action.propertyIds,
          );
        case "remove":
          return removeWorkspaceMember(action.workspaceId, action.memberId);
        case "cancelInvitation":
          return cancelWorkspaceInvitation(
            action.workspaceId,
            action.invitationId,
          );
      }
    },
    onSuccess: async (_, action) => {
      if (action.kind === "cancelInvitation") {
        await queryClient.invalidateQueries({
          queryKey: ["workspace-invitations", userId, action.workspaceId],
        });
      } else {
        await queryClient.invalidateQueries({
          queryKey: ["workspace-members", userId, action.workspaceId],
        });
        if (action.kind === "assign") {
          await queryClient.invalidateQueries({
            queryKey: [
              "workspace-member-properties",
              userId,
              action.workspaceId,
              action.memberId,
            ],
          });
        }
      }
      if (
        action.kind === "assign" ||
        action.kind === "remove" ||
        action.kind === "role"
      ) {
        setEditingMemberId(null);
        setSelectedPropertyIds(null);
        setRemovingMemberId(null);
      }
    },
  });

  async function apply(action: MemberAction) {
    setErrorMessage(null);
    try {
      await mutation.mutateAsync(action);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiRequestError
          ? error.message
          : "We could not save this change. Please try again.",
      );
    }
  }

  const pendingInvitations = (invitationsQuery.data ?? [])
    .filter(
      (invitation) =>
        !invitation.acceptedAt &&
        !invitation.cancelledAt &&
        new Date(invitation.expiresAt).getTime() > currentTime,
    )
    .sort(compareWorkspacePeople);
  const sortedMembers = [...(membersQuery.data ?? [])].sort(
    compareWorkspacePeople,
  );
  const assignedIds = memberPropertiesQuery.data?.propertyIds ?? [];
  const selectedIds = selectedPropertyIds ?? assignedIds;
  const selectionChanged =
    selectedIds.length !== assignedIds.length ||
    selectedIds.some((id) => !assignedIds.includes(id));
  const editingMember = membersQuery.data?.find(
    (member) => member.userId === editingMemberId,
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-9 sm:px-8 lg:py-12">
      <h1 className="text-app-foreground text-[29px] font-medium tracking-tight">
        Members
      </h1>
      <p className="text-app-secondary mt-1 text-sm">
        Manage access to this workspace and its properties.
      </p>
      {!canAdminister ? (
        <section className="border-app-border mt-8 rounded-xl border p-6">
          <h2 className="text-app-foreground text-lg font-medium">
            Owner access required
          </h2>
          <p className="text-app-secondary mt-2 text-sm">
            Only the workspace owner can manage members and invitations.
          </p>
        </section>
      ) : (
        <>
          {errorMessage && (
            <p role="alert" className="text-destructive mt-6 text-sm">
              {errorMessage}
            </p>
          )}
          <section className="border-app-border bg-card mt-8 rounded-xl border">
            <div className="border-app-border border-b px-5 py-4">
              <h2 className="text-app-foreground text-lg font-medium">
                Active members
              </h2>
            </div>
            {membersQuery.isPending ? (
              <p role="status" className="text-app-secondary p-5 text-sm">
                Loading members…
              </p>
            ) : membersQuery.isError ? (
              <div role="alert" className="p-5 text-sm">
                <p>We could not load members.</p>
                <Button
                  variant="outline"
                  className="mt-3"
                  onClick={() => void membersQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : membersQuery.data?.length === 0 ? (
              <p className="text-app-secondary p-5 text-sm">
                No active members.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="text-app-secondary border-app-border border-b text-xs">
                    <tr>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Name
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Email
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Role
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Property access
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedMembers.map((member) => (
                      <tr
                        key={member.userId}
                        className="border-app-border border-b last:border-b-0"
                      >
                        <td className="text-app-foreground px-5 py-3 font-medium">
                          {memberName(member)}
                        </td>
                        <td className="text-app-secondary px-5 py-3">
                          {member.email}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <MembershipRoleTag role={member.role} />
                            {member.role !== "owner" && (
                              <select
                                aria-label={`Role for ${memberName(member)}`}
                                className="border-app-border bg-background text-app-foreground min-h-9 rounded-lg border px-2 text-sm"
                                value=""
                                disabled={mutation.isPending}
                                onChange={(event) =>
                                  void apply({
                                    kind: "role",
                                    workspaceId: workspaceId!,
                                    memberId: member.userId,
                                    role: event.target.value as
                                      "full_access" | "restricted_access",
                                  })
                                }
                              >
                                <option value="" disabled>
                                  Change access
                                </option>
                                <option value="full_access">
                                  {roleNames.full_access}
                                </option>
                                <option value="restricted_access">
                                  {roleNames.restricted_access}
                                </option>
                              </select>
                            )}
                          </div>
                        </td>
                        <td className="text-app-secondary px-5 py-3">
                          {accessSummary(member)}
                        </td>
                        <td className="px-5 py-3">
                          {member.role !== "owner" && (
                            <div className="flex items-center gap-2">
                              {member.role === "restricted_access" && (
                                <Button
                                  variant="outline"
                                  disabled={mutation.isPending}
                                  onClick={() => {
                                    setEditingMemberId(member.userId);
                                    setSelectedPropertyIds(null);
                                    setRemovingMemberId(null);
                                  }}
                                >
                                  Assign properties
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                disabled={mutation.isPending}
                                onClick={() => {
                                  setRemovingMemberId(member.userId);
                                  setEditingMemberId(null);
                                }}
                              >
                                Remove
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {editingMember && editingMember.role === "restricted_access" && (
            <section
              className="border-app-border bg-card mt-5 rounded-xl border p-5"
              aria-label={`Property access for ${memberName(editingMember)}`}
            >
              <h2 className="text-app-foreground text-base font-medium">
                Property access for {memberName(editingMember)}
              </h2>
              <p className="text-app-secondary mt-1 text-sm">
                Choose the properties this member can access. An empty selection
                is allowed.
              </p>
              {propertiesQuery.isPending || memberPropertiesQuery.isPending ? (
                <p role="status" className="text-app-secondary mt-4 text-sm">
                  Loading properties…
                </p>
              ) : propertiesQuery.isError || memberPropertiesQuery.isError ? (
                <div role="alert" className="mt-4 text-sm">
                  <p>We could not load property access.</p>
                  <Button
                    variant="outline"
                    className="mt-3"
                    onClick={() => {
                      void propertiesQuery.refetch();
                      void memberPropertiesQuery.refetch();
                    }}
                  >
                    Try again
                  </Button>
                </div>
              ) : (
                <>
                  {(propertiesQuery.data?.properties.length ?? 0) === 0 ? (
                    <p className="text-app-secondary mt-4 text-sm">
                      No properties have been registered yet.
                    </p>
                  ) : (
                    <fieldset className="mt-4 space-y-2">
                      <legend className="sr-only">Assigned properties</legend>
                      {propertiesQuery.data?.properties.map((property) => (
                        <label
                          key={property.id}
                          className="border-app-border flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(property.id)}
                            onChange={(event) =>
                              setSelectedPropertyIds(
                                event.target.checked
                                  ? [...selectedIds, property.id]
                                  : selectedIds.filter(
                                      (id) => id !== property.id,
                                    ),
                              )
                            }
                            className="accent-app-accent size-4"
                          />
                          <span>{property.name || property.addressLine1}</span>
                        </label>
                      ))}
                    </fieldset>
                  )}
                  <div className="mt-4 flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setEditingMemberId(null);
                        setSelectedPropertyIds(null);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      disabled={!selectionChanged || mutation.isPending}
                      onClick={() =>
                        void apply({
                          kind: "assign",
                          workspaceId: workspaceId!,
                          memberId: editingMember.userId,
                          propertyIds: selectedIds,
                        })
                      }
                    >
                      {mutation.isPending ? "Saving…" : "Save property access"}
                    </Button>
                  </div>
                </>
              )}
            </section>
          )}

          {removingMemberId && (
            <section
              role="group"
              aria-label="Remove member confirmation"
              className="border-app-border bg-card mt-5 rounded-xl border p-5"
            >
              <h2 className="text-app-foreground text-base font-medium">
                Remove member?
              </h2>
              <p className="text-app-secondary mt-1 text-sm">
                They will lose access to this workspace and its properties.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setRemovingMemberId(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  disabled={mutation.isPending}
                  onClick={() =>
                    void apply({
                      kind: "remove",
                      workspaceId: workspaceId!,
                      memberId: removingMemberId,
                    })
                  }
                >
                  {mutation.isPending ? "Removing…" : "Confirm removal"}
                </Button>
              </div>
            </section>
          )}

          <section className="border-app-border bg-card mt-8 rounded-xl border">
            <div className="border-app-border flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
              <h2 className="text-app-foreground text-lg font-medium">
                Pending invitations
              </h2>
              <Button
                type="button"
                disabled={mutation.isPending}
                onClick={() => setInvitationRole("full_access")}
              >
                Add member
              </Button>
            </div>
            <p className="text-app-secondary px-5 pt-3 text-[13px]">
              Saved invitations have not been emailed. Membership starts only
              after acceptance.
            </p>
            {invitationsQuery.isPending ? (
              <p role="status" className="text-app-secondary p-5 text-sm">
                Loading invitations…
              </p>
            ) : invitationsQuery.isError ? (
              <div role="alert" className="p-5 text-sm">
                <p>We could not load invitations.</p>
                <Button
                  variant="outline"
                  className="mt-3"
                  onClick={() => void invitationsQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : pendingInvitations.length === 0 ? (
              <p className="text-app-secondary p-5 text-sm">
                No pending invitations.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] text-left text-sm">
                  <thead className="text-app-secondary border-app-border border-b text-xs">
                    <tr>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Name
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Email
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Role
                      </th>
                      <th scope="col" className="px-5 py-3 font-semibold">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingInvitations.map((invitation) => (
                      <tr
                        key={invitation.id}
                        className="border-app-border border-b last:border-b-0"
                      >
                        <td className="px-5 py-3">
                          {invitation.firstName} {invitation.lastName}
                        </td>
                        <td className="text-app-secondary px-5 py-3">
                          {invitation.email}
                        </td>
                        <td className="px-5 py-3">
                          <MembershipRoleTag role={invitation.role} />
                        </td>
                        <td className="px-5 py-3">
                          <Button
                            variant="ghost"
                            disabled={mutation.isPending}
                            onClick={() =>
                              void apply({
                                kind: "cancelInvitation",
                                workspaceId: workspaceId!,
                                invitationId: invitation.id,
                              })
                            }
                          >
                            Cancel invitation
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          {invitationRole && workspaceId && userId && (
            <InvitationModal
              workspaceId={workspaceId}
              userId={userId}
              initialRole={invitationRole}
              onClose={() => setInvitationRole(null)}
            />
          )}
        </>
      )}
    </main>
  );
}
