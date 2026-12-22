import { apiRequest } from "@/lib/api/client";

export type Workspace = {
  id: string;
  name: string;
  createdAt: string;
  role: "owner" | "member";
};

export const listWorkspaces = () => apiRequest<Workspace[]>("workspaces");

export const ACTIVE_WORKSPACE_KEY = "realbalance-active-workspace-id";
