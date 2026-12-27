import { apiRequest } from "@/lib/api/client";

export interface AuthenticatedUser {
  id: string;
  email: string;
  first_name: string;
  middle_names: string | null;
  last_name: string;
}

interface LoginResponse {
  id: string;
  email: string;
}

export function login(email: string, password: string): Promise<LoginResponse> {
  return apiRequest<LoginResponse>("auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function register(
  email: string,
  password: string,
  names: { firstName: string; middleNames: string; lastName: string },
): Promise<{ user_id: string; email: string; workspace_id: string }> {
  return apiRequest<{ user_id: string; email: string; workspace_id: string }>(
    "auth/register",
    {
      method: "POST",
      body: JSON.stringify({
        email,
        password,
        first_name: names.firstName.trim(),
        middle_names: names.middleNames.trim() || null,
        last_name: names.lastName.trim(),
      }),
    },
  );
}

export function getCurrentUser(): Promise<AuthenticatedUser> {
  return apiRequest<AuthenticatedUser>("auth/me");
}

export function logout(): Promise<void> {
  return apiRequest<void>("auth/logout", { method: "POST" });
}

export function safeReturnTo(value: string | null): string | null {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\")
  ) {
    return null;
  }

  try {
    const target = new URL(value, window.location.origin);
    if (target.origin !== window.location.origin) return null;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}
