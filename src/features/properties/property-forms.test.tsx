import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, it, expect } from "vitest";

afterEach(cleanup);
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
  const repaymentType = screen.getByLabelText(/Mortgage type/);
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

it("requires a specific existing mortgage before linking and hides new mortgage fields", async () => {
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
          existingMortgages={[
            {
              id: "mortgage-1",
              lender: "Example Bank",
              repaymentType: "interest_only",
              dealEndMonth: null,
              dealEndYear: null,
              properties: [
                {
                  id: "property-1",
                  addressLine1: "1 High Street",
                  postcode: null,
                },
              ],
            },
          ]}
        />
        <button disabled={!!mortgageValidationMessage(value, answered)}>
          Continue
        </button>
      </>
    );
  }
  const actor = userEvent.setup();
  render(<Form />);
  await actor.click(screen.getByLabelText("Yes"));
  expect(screen.getByLabelText("Add a new mortgage")).toBeChecked();
  await actor.click(screen.getByLabelText("Link to an existing mortgage"));
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  expect(screen.queryByLabelText(/Mortgage type/)).toBeNull();
  await actor.click(screen.getByRole("button", { name: /1 High Street/ }));
  expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
});

it("accepts any lender name in a plain input and normalises it on blur", async () => {
  function Form() {
    const [value, setValue] = useState<MortgageInput>({
      ...emptyMortgage,
      hasMortgage: true,
      repaymentType: "interest_only",
    });
    return (
      <>
        <MortgageFields
          value={value}
          answered
          showMortgageQuestion={false}
          onChange={setValue}
          onAnswer={() => {}}
        />
        <output data-testid="lender-value">
          {value.lender ?? "Not provided"}
        </output>
      </>
    );
  }

  const actor = userEvent.setup();
  render(<Form />);
  const lender = screen.getByRole("textbox", { name: "Lender (Optional)" });
  expect(lender).toHaveAttribute("placeholder", "e.g. Halifax");
  expect(lender).not.toHaveAttribute("list");
  expect(document.querySelector("datalist")).toBeNull();

  await actor.type(lender, "  Unlisted Building Society  ");
  fireEvent.blur(lender);
  expect(lender).toHaveValue("Unlisted Building Society");
  expect(screen.getByTestId("lender-value")).toHaveTextContent(
    "Unlisted Building Society",
  );

  await actor.clear(lender);
  await actor.type(lender, "   ");
  fireEvent.blur(lender);
  expect(lender).toHaveValue("");
  expect(screen.getByTestId("lender-value")).toHaveTextContent("Not provided");
});
