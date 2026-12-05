import { apiRequest } from "@/lib/api/client";

export interface AuthenticatedUser {
  id: string;
  email: string;
  display_name: string | null;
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
  displayName?: string,
): Promise<{ user_id: string; email: string }> {
  return apiRequest<{ user_id: string; email: string }>("auth/register", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      display_name: displayName?.trim() || undefined,
    }),
  });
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
