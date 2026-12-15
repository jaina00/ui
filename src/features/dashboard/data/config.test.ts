import { describe, expect, it } from "vitest";
import { resolveDashboardMockScenario } from "./config";

describe("dashboard data source configuration", () => {
  it("defaults to the complete mock scenario in development", () => {
    expect(
      resolveDashboardMockScenario("development", undefined, undefined),
    ).toBe("both");
    expect(
      resolveDashboardMockScenario("development", "mock", "no-managed"),
    ).toBe("no-managed");
    expect(
      resolveDashboardMockScenario("development", "real", "both"),
    ).toBeUndefined();
  });

  it("never enables fixtures outside development", () => {
    expect(
      resolveDashboardMockScenario("production", "mock", "both"),
    ).toBeUndefined();
    expect(
      resolveDashboardMockScenario("test", "mock", "both"),
    ).toBeUndefined();
  });
});
