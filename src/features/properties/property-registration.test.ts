import { describe, expect, it } from "vitest";
import { ApiRequestError } from "@/lib/api/client";
import { registrationErrorMessage } from "./property-registration";

describe("property registration errors", () => {
  it("does not display a raw Not Found response", () => {
    expect(
      registrationErrorMessage(new ApiRequestError("Not Found", 404)),
    ).toBe(
      "We couldn't add this property. Your details are still here; please try again.",
    );
  });

  it("gives a contextual message for an unavailable structure version", () => {
    expect(
      registrationErrorMessage(
        new ApiRequestError(
          "Structure not available",
          400,
          "invalid_assignment",
        ),
      ),
    ).toContain("Structure not available");
  });
});
