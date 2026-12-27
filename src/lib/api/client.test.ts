import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, ApiRequestError } from "./client";
import { listProperties } from "@/features/properties/api";

describe("apiRequest", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.sessionStorage.clear();
  });

  it("sends the selected workspace only for property requests", async () => {
    window.sessionStorage.setItem(
      "realbalance-active-workspace-id",
      "workspace-1",
    );
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response("{}", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("properties");
    await apiRequest("hmrc/enrolments");
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toHaveProperty(
      "get",
    );
    expect(
      ((fetchMock.mock.calls[0][1] as RequestInit).headers as Headers).get(
        "X-Workspace-Id",
      ),
    ).toBe("workspace-1");
    expect(
      ((fetchMock.mock.calls[1][1] as RequestInit).headers as Headers).has(
        "X-Workspace-Id",
      ),
    ).toBe(false);
  });

  it("uses the workspace captured by a property query even after the selection changes", async () => {
    window.sessionStorage.setItem(
      "realbalance-active-workspace-id",
      "workspace-b",
    );
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ properties: [], total: 0 }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await listProperties("workspace-a");
    expect(
      ((fetchMock.mock.calls[0][1] as RequestInit).headers as Headers).get(
        "X-Workspace-Id",
      ),
    ).toBe("workspace-a");
  });

  it("sends requests through the same-origin API path", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), {
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest<{ status: string }>("/health")).resolves.toEqual({
      status: "ok",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/health",
      expect.objectContaining({ credentials: "same-origin" }),
    );
  });

  it("preserves structured backend errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: "email_already_registered",
            message: "Email is already registered",
          }),
          {
            status: 409,
            headers: { "Content-Type": "application/json" },
          },
        ),
      ),
    );

    await expect(apiRequest("auth/register")).rejects.toMatchObject<
      Partial<ApiRequestError>
    >({
      name: "ApiRequestError",
      status: 409,
      code: "email_already_registered",
      message: "Email is already registered",
    });
  });

  it("supports empty successful responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
    );

    await expect(
      apiRequest<void>("auth/logout", { method: "POST" }),
    ).resolves.toBeUndefined();
  });

  it("signals invalid application sessions to the app shell", async () => {
    const dispatch = vi.spyOn(window, "dispatchEvent");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "session_expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    await expect(
      apiRequest("hmrc/enrolments/enrolment-1/obligations"),
    ).rejects.toMatchObject({
      status: 401,
      code: "session_expired",
    });
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: "auth:unauthorized" }),
    );
  });
});
