export interface ApiErrorBody {
  error?: string;
  message?: string;
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const apiPath = path.replace(/^\/+/, "");
  const headers = new Headers(init.headers);
  if (apiPath.startsWith("properties") && typeof window !== "undefined") {
    const workspaceId = window.sessionStorage.getItem(
      "realbalance-active-workspace-id",
    );
    if (workspaceId && !headers.has("X-Workspace-Id"))
      headers.set("X-Workspace-Id", workspaceId);
  }
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`/api/${apiPath}`, {
    ...init,
    credentials: "same-origin",
    headers,
  });

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    const errorBody: ApiErrorBody | undefined =
      typeof body === "object" && body !== null
        ? {
            error:
              "error" in body && typeof body.error === "string"
                ? body.error
                : undefined,
            message:
              "message" in body && typeof body.message === "string"
                ? body.message
                : undefined,
          }
        : undefined;

    const error = new ApiRequestError(
      errorBody?.message ?? (response.statusText || "Request failed"),
      response.status,
      errorBody?.error,
    );
    if (
      response.status === 401 &&
      !apiPath.startsWith("auth/login") &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
    }
    throw error;
  }

  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
