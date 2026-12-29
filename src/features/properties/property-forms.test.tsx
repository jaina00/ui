import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { it, expect } from "vitest";
import type { MortgageInput } from "./api";
import {
  emptyMortgage,
  MortgageFields,
  mortgageValidationMessage,
} from "./property-forms";

it("validates conditional mortgage fields after blur and disables continuation until valid", async () => {
  function Form() {
    const [value, setValue] = useState<MortgageInput>(emptyMortgage);
    const [answered, setAnswered] = useState(false);
    return (
      <>
        <MortgageFields
          value={value}
          answered={answered}
          onChange={setValue}
          onAnswer={setAnswered}
        />
        <button disabled={!!mortgageValidationMessage(value, answered)}>
          Continue
        </button>
      </>
    );
  }

  const actor = userEvent.setup();
  render(<Form />);
  const continueButton = screen.getByRole("button", { name: "Continue" });
  expect(continueButton).toBeDisabled();
  expect(screen.queryByText("Select a repayment type.")).toBeNull();

  await actor.click(screen.getByLabelText("Yes"));
  const repaymentType = screen.getByLabelText(/Mortgage repayment type/);
  fireEvent.blur(repaymentType);
  expect(screen.getByText("Select a repayment type.")).toBeVisible();
  expect(continueButton).toBeDisabled();
  await actor.selectOptions(repaymentType, "interest_only");
  expect(screen.queryByText("Select a repayment type.")).toBeNull();
  expect(continueButton).toBeEnabled();

  await actor.selectOptions(screen.getByLabelText(/Month/), "1");
  expect(continueButton).toBeDisabled();
  const year = screen.getByLabelText(/Year/);
  fireEvent.blur(year);
  expect(screen.getByText("Enter a year.")).toBeVisible();
  await actor.type(year, "1800");
  expect(screen.getByText("Enter a year between 1900 and 2200.")).toBeVisible();
  expect(continueButton).toBeDisabled();
  await actor.clear(year);
  await actor.type(year, "2028");
  expect(screen.queryByText("Enter a year between 1900 and 2200.")).toBeNull();
  expect(continueButton).toBeEnabled();
});
