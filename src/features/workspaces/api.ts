import { apiRequest } from "@/lib/api/client";

export type Workspace = {
  id: string;
  name: string;
  createdAt: string;
  role: "owner" | "full_access" | "restricted_access";
};

export const listWorkspaces = () => apiRequest<Workspace[]>("workspaces");

export const getWorkspace = (id: string) =>
  apiRequest<Workspace>(`workspaces/${encodeURIComponent(id)}`);

export const renameWorkspace = (id: string, name: string) =>
  apiRequest<Workspace>(`workspaces/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });

export const ACTIVE_WORKSPACE_KEY = "realbalance-active-workspace-id";

export type WorkspaceMember = {
  userId: string;
  firstName: string;
  middleNames: string | null;
  lastName: string;
  email: string;
  role: Workspace["role"];
  joinedAt: string;
  assignedPropertyCount: number;
};

export type WorkspaceInvitation = {
  id: string;
  workspaceId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "full_access" | "restricted_access";
  expiresAt: string;
  acceptedAt: string | null;
  cancelledAt: string | null;
};

const workspacePath = (workspaceId: string) =>
  `workspaces/${encodeURIComponent(workspaceId)}`;
const memberPath = (workspaceId: string, memberId: string) =>
  `${workspacePath(workspaceId)}/members/${encodeURIComponent(memberId)}`;

export const listWorkspaceMembers = (workspaceId: string) =>
  apiRequest<WorkspaceMember[]>(`${workspacePath(workspaceId)}/members`);

export const changeWorkspaceMemberRole = (
  workspaceId: string,
  memberId: string,
  role: "full_access" | "restricted_access",
) =>
  apiRequest<void>(memberPath(workspaceId, memberId), {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });

export const listMemberProperties = (workspaceId: string, memberId: string) =>
  apiRequest<{ propertyIds: string[] }>(
    `${memberPath(workspaceId, memberId)}/properties`,
  );

export const setMemberProperties = (
  workspaceId: string,
  memberId: string,
  propertyIds: string[],
) =>
  apiRequest<void>(`${memberPath(workspaceId, memberId)}/properties`, {
    method: "PUT",
    body: JSON.stringify({ propertyIds }),
  });

export const removeWorkspaceMember = (workspaceId: string, memberId: string) =>
  apiRequest<void>(memberPath(workspaceId, memberId), { method: "DELETE" });

export const listWorkspaceInvitations = (workspaceId: string) =>
  apiRequest<WorkspaceInvitation[]>(
    `${workspacePath(workspaceId)}/invitations`,
  );

export const createWorkspaceInvitation = (
  workspaceId: string,
  input: {
    firstName: string;
    lastName: string;
    email: string;
    role: WorkspaceInvitation["role"];
  },
) =>
  apiRequest<WorkspaceInvitation>(`${workspacePath(workspaceId)}/invitations`, {
    method: "POST",
    body: JSON.stringify(input),
  });

export const cancelWorkspaceInvitation = (
  workspaceId: string,
  invitationId: string,
) =>
  apiRequest<void>(
    `${workspacePath(workspaceId)}/invitations/${encodeURIComponent(invitationId)}`,
    { method: "DELETE" },
  );
