import { isMockScenario, type MockScenario } from "./mock";

export function resolveDashboardMockScenario(
  environment: string | undefined,
  source: string | undefined,
  scenario: string | undefined,
): MockScenario | undefined {
  if (environment !== "development" || source === "real") return undefined;
  return isMockScenario(scenario) ? scenario : "both";
}
