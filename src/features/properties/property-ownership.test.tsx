import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSelectionContext } from "@/features/auth/dashboard-layout";
import { PropertyOwnership } from "./property-ownership";
import type { OwnershipAssignment, OwnershipCorrection } from "./api";

const workspace = {
  id: "workspace-a",
  name: "Test",
  role: "owner" as const,
  createdAt: "2026-01-01",
};
const original: OwnershipAssignment = {
  id: "assignment-a",
  propertyId: "property-a",
  structureId: "structure-a",
  structureName: "Original",
  versionId: "version-a",
  effectiveFrom: "2021-04-21",
  effectiveTo: null,
  shares: [
    {
      propertyOwnerId: "owner-a",
      ownerDisplayName: "Alice Brown",
      ownerType: "individual",
      ownershipPercentage: "100",
      incomeExpensePercentage: "100",
    },
  ],
};
const structures = [
  {
    id: "structure-a",
    name: "Original",
    versionId: "version-a",
    shares: original.shares,
    assignedPropertyCount: 1,
  },
  {
    id: "structure-b",
    name: "New split",
    versionId: "version-b",
    assignedPropertyCount: 0,
    shares: [
      {
        propertyOwnerId: "owner-a",
        ownerDisplayName: "Alice Brown",
        ownerType: "individual",
        ownershipPercentage: "20",
        incomeExpensePercentage: "20",
      },
      {
        propertyOwnerId: "owner-b",
        ownerDisplayName: "Bob Jones",
        ownerType: "individual",
        ownershipPercentage: "80",
        incomeExpensePercentage: "80",
      },
    ],
  },
];
function setup(
  history: OwnershipAssignment[] = [original],
  corrections: OwnershipCorrection[] = [],
) {
  const calls: { path: string; init: RequestInit }[] = [];
  const fetchMock = vi.fn(async (path: string, init: RequestInit) => {
    calls.push({ path, init });
    if (init.method === "POST" || init.method === "PUT")
      return new Response(null, { status: 204 });
    const data = path.endsWith("ownership-corrections")
      ? corrections
      : path.endsWith("ownership-assignments")
        ? history
        : structures;
    return new Response(JSON.stringify(data), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <WorkspaceSelectionContext.Provider value={workspace}>
        <PropertyOwnership propertyId="property-a" current={original} />
      </WorkspaceSelectionContext.Provider>
    </QueryClientProvider>,
  );
  return { calls };
}
describe("property ownership changes", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  it("keeps corrections outside the dated ownership timeline", async () => {
    setup(
      [
        { ...original, effectiveTo: "2025-01-01" },
        {
          ...original,
          id: "scheduled",
          structureName: "Scheduled split",
          effectiveFrom: "2099-01-01",
          effectiveTo: null,
        },
      ],
      [
        {
          id: "correction-a",
          assignmentId: original.id,
          previousVersionId: "old",
          correctedVersionId: "version-a",
          effectiveFrom: "2021-04-21",
          effectiveTo: "2025-01-01",
          correctedByUserId: "user-a",
          correctedByName: "Alice Brown",
          correctedAt: "2026-01-02T12:00:00Z",
          previousStructureName: "Incorrect split",
          correctedStructureName: "Original",
          previousShares: original.shares,
          correctedShares: original.shares,
        },
      ],
    );
    const timeline = await screen.findByRole("heading", {
      name: "Ownership history",
    });
    const timelineSection = timeline.closest("section")!;
    expect(
      await within(timelineSection).findByText(/Historical/),
    ).toBeVisible();
    expect(within(timelineSection).getByText(/· Scheduled$/)).toBeVisible();
    expect(within(timelineSection).queryByText(/Incorrect split/)).toBeNull();
    expect(
      await screen.findByText("Previous record: Incorrect split"),
    ).toBeVisible();
  });
  it("reviews a dated ownership change before submitting", async () => {
    const { calls } = setup();
    const user = userEvent.setup();
    await screen.findByText("Ownership history");
    await user.click(screen.getByRole("button", { name: "Change ownership" }));
    await user.selectOptions(
      screen.getByRole("combobox", { name: /Ownership structure/ }),
      "version-b",
    );
    await user.type(screen.getByLabelText(/Effective date/), "2027-02-01");
    await user.click(screen.getByRole("button", { name: "Review ownership" }));
    expect(screen.getByText("Proposed ownership")).toBeVisible();
    expect(screen.getAllByText("20%").length).toBeGreaterThan(0);
    expect(screen.getAllByText("80%").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Confirm ownership" }));
    await waitFor(() =>
      expect(
        calls.some(
          ({ path, init }) =>
            path.endsWith("ownership-assignments") && init.method === "POST",
        ),
      ).toBe(true),
    );
    const request = calls.find(
      ({ path, init }) =>
        path.endsWith("ownership-assignments") && init.method === "POST",
    )!;
    expect(JSON.parse(request.init.body as string)).toEqual({
      propertyIds: ["property-a"],
      versionId: "version-b",
      effectiveFrom: "2027-02-01",
    });
    expect(new Headers(request.init.headers).get("X-Workspace-Id")).toBe(
      "workspace-a",
    );
  });
  it("corrects a period without submitting a new effective date", async () => {
    const { calls } = setup();
    const user = userEvent.setup();
    await screen.findByRole("button", { name: /Actions for Original/ });
    await user.click(
      screen.getByRole("button", { name: /Actions for Original/ }),
    );
    await user.click(screen.getByRole("button", { name: "Correct ownership" }));
    await user.selectOptions(
      screen.getByRole("combobox", { name: /Ownership structure/ }),
      "version-b",
    );
    await user.click(screen.getByRole("button", { name: "Review ownership" }));
    await user.click(screen.getByRole("button", { name: "Confirm ownership" }));
    await waitFor(() =>
      expect(
        calls.some(
          ({ path, init }) =>
            path.endsWith("assignment-a") && init.method === "PUT",
        ),
      ).toBe(true),
    );
    const request = calls.find(
      ({ path, init }) =>
        path.endsWith("assignment-a") && init.method === "PUT",
    )!;
    expect(JSON.parse(request.init.body as string)).toEqual({
      versionId: "version-b",
    });
  });
});
