import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginForm, RegistrationForm } from "./auth-forms";

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn() } }));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));

function renderForm(form: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{form}</QueryClientProvider>,
  );
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("authentication forms", () => {
  beforeEach(() => {
    router.replace.mockClear();
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("logs in using the same-origin API and returns to a safe requested page", async () => {
    window.history.replaceState(
      null,
      "",
      "/login?returnTo=%2Fhmrc%2Fobligations%3FtaxYear%3D2026-27",
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ id: "user-1", email: "person@example.com" }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    renderForm(<LoginForm />);
    await user.type(screen.getByLabelText("Email"), "person@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(
        "/hmrc/obligations?taxYear=2026-27",
      ),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        body: JSON.stringify({
          email: "person@example.com",
          password: "password123",
        }),
      }),
    );
  });

  it("does not redirect to an external return URL", async () => {
    window.history.replaceState(
      null,
      "",
      "/login?returnTo=https%3A%2F%2Fevil.example",
    );
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ id: "user-1", email: "person@example.com" }),
        ),
    );
    const user = userEvent.setup();

    renderForm(<LoginForm />);
    await user.type(screen.getByLabelText("Email"), "person@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/home"));
  });

  it("registers, signs in, and reports mismatched passwords without sending a request", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            user_id: "user-1",
            email: "person@example.com",
            workspace_id: "workspace-1",
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({ id: "user-1", email: "person@example.com" }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    renderForm(<RegistrationForm />);
    await user.type(screen.getByLabelText("First name"), "Person");
    await user.type(screen.getByLabelText("Middle name(s) (optional)"), "Ann");
    await user.type(screen.getByLabelText("Last name"), "Example");
    await user.type(screen.getByLabelText("Email"), "person@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.type(screen.getByLabelText("Confirm password"), "different123");
    await user.tab();
    expect(
      await screen.findByText("Passwords do not match"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Create account" }),
    ).toBeDisabled();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Confirm password"), {
      target: { value: "password123" },
    });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Create account" }),
      ).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/auth/register",
      expect.objectContaining({
        body: JSON.stringify({
          email: "person@example.com",
          password: "password123",
          first_name: "Person",
          middle_names: "Ann",
          last_name: "Example",
        }),
      }),
    );
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(
        "/workspace/setup?workspaceId=workspace-1",
      ),
    );
  });

  it("requires first and last names before registration", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    renderForm(<RegistrationForm />);
    await user.type(screen.getByLabelText("Email"), "person@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.type(screen.getByLabelText("Confirm password"), "password123");
    expect(
      screen.getByRole("button", { name: "Create account" }),
    ).toBeDisabled();
    await user.click(screen.getByLabelText("First name"));
    await user.tab();
    await user.click(screen.getByLabelText("Last name"));
    await user.tab();

    expect(await screen.findByText("Enter your first name")).toBeVisible();
    expect(screen.getByText("Enter your last name")).toBeVisible();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
