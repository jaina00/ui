import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategorySelector } from "./category-selector";
import { categoryColour, categoryPanelColour } from "./category-colours";
import { formatMoney, penniesToDecimal, toPennies } from "./money";
import type { TransactionCategory } from "./api";

const parent = (
  code: string,
  name: string,
  transactionType: TransactionCategory["transactionType"] = "expense",
): TransactionCategory => ({
  id: code,
  code,
  name,
  parentId: null,
  transactionType,
  classification: null,
  displayOrder: 10,
  isActive: true,
});

const leaf = (
  code: string,
  name: string,
  parentId: string,
  transactionType: TransactionCategory["transactionType"] = "expense",
): TransactionCategory => ({
  id: code,
  code,
  name,
  parentId,
  transactionType,
  classification: transactionType === "income" ? "income" : "revenue_expense",
  displayOrder: 10,
  isActive: true,
});

const categories: TransactionCategory[] = [
  parent("maintenance", "Maintenance"),
  leaf("repairs", "Repairs", "maintenance"),
  leaf("cleaning", "Cleaning", "maintenance"),
  leaf("pest_control", "Pest control", "maintenance"),
  parent("insurance", "Insurance"),
  leaf("landlord_insurance", "Landlord insurance", "insurance"),
  parent("mortgage_finance", "Mortgage & finance"),
  leaf("mortgage_interest", "Mortgage interest", "mortgage_finance"),
  parent("professional_fees", "Professional fees"),
  leaf("letting_agent_fees", "Letting agent fees", "professional_fees"),
  parent("bills_utilities", "Bills & utilities"),
  leaf("service_charges", "Service charges", "bills_utilities"),
  parent("rental_income", "Rental income", "income"),
  leaf("rent", "Rent", "rental_income", "income"),
  { ...leaf("inactive", "Inactive", "maintenance"), isActive: false },
];

afterEach(cleanup);

describe("money", () => {
  it("uses exact pennies and rejects excessive precision", () => {
    expect(toPennies("100.01")).toBe(BigInt(10001));
    expect(toPennies("0.001")).toBeNull();
    expect(formatMoney("-1234.50")).toBe("−£1,234.50");
    expect(penniesToDecimal(BigInt(15001))).toBe("150.01");
    expect(penniesToDecimal(BigInt(-50))).toBe("-0.50");
  });
});

describe("category selector", () => {
  it("uses a light parent tint for income and expense panels without changing button colours", () => {
    for (const code of ["maintenance", "rental_income"]) {
      expect(categoryPanelColour(code).backgroundColor).toBe(
        `color-mix(in srgb, ${categoryColour(code).backgroundColor} 25%, var(--card) 75%)`,
      );
      expect(categoryPanelColour(code).backgroundColor).not.toBe(
        categoryColour(code).backgroundColor,
      );
    }
  });
  it("shows only active shortcuts for the current transaction type and selects a leaf directly", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <CategorySelector
        categories={categories}
        transactionType="expense"
        selectedId=""
        onChange={onChange}
      />,
    );
    const expenseShortcuts = within(
      screen.getByRole("group", { name: "Common categories" }),
    );
    expect(
      expenseShortcuts
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual([
      "Repairs",
      "Mortgage interest",
      "Landlord insurance",
      "Letting agent fees",
      "Cleaning",
      "Service charges",
    ]);
    expect(screen.queryByRole("button", { name: "Inactive" })).toBeNull();
    await user.click(expenseShortcuts.getByRole("button", { name: "Repairs" }));
    expect(onChange).toHaveBeenCalledWith("repairs");
    rerender(
      <CategorySelector
        categories={categories}
        transactionType="expense"
        selectedId="repairs"
        onChange={onChange}
      />,
    );
    expect(screen.getByText("Maintenance · Repairs")).toBeTruthy();
    rerender(
      <CategorySelector
        categories={categories}
        transactionType="income"
        selectedId=""
        onChange={onChange}
      />,
    );
    const incomeShortcuts = within(
      screen.getByRole("group", { name: "Common categories" }),
    );
    expect(incomeShortcuts.getAllByRole("button")).toHaveLength(1);
    await user.click(incomeShortcuts.getByRole("button", { name: "Rent" }));
    expect(onChange).toHaveBeenLastCalledWith("rent");
  });
  it("selects a non-common leaf through its parent", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <CategorySelector
        categories={categories}
        transactionType="expense"
        selectedId=""
        onChange={onChange}
      />,
    );
    expect(screen.queryByRole("button", { name: "Pest control" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Maintenance" }));
    await user.click(
      within(screen.getByLabelText("Subcategories")).getByRole("button", {
        name: "Pest control",
      }),
    );
    expect(onChange).toHaveBeenCalledWith("pest_control");
  });
  it("searches leaves directly and hides shortcuts during search", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <CategorySelector
        categories={categories}
        transactionType="expense"
        selectedId=""
        onChange={onChange}
      />,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Search categories" }),
      "pest",
    );
    expect(
      screen.queryByRole("group", { name: "Common categories" }),
    ).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Maintenance · Pest control" }),
    );
    expect(onChange).toHaveBeenCalledWith("pest_control");
    expect(screen.queryByRole("button", { name: "Rent" })).toBeNull();
  });
  it("shows selected categories without advisory copy", () => {
    const onChange = vi.fn();
    const available = [
      ...categories,
      parent("furniture_appliances", "Furniture & appliances"),
      leaf(
        "replacement_appliances",
        "Replacement appliances",
        "furniture_appliances",
      ),
      parent("other_property_income", "Other property income", "income"),
      leaf(
        "insurance_proceeds",
        "Insurance recoveries (revenue)",
        "other_property_income",
        "income",
      ),
    ];
    const { rerender } = render(
      <CategorySelector
        categories={available}
        transactionType="expense"
        selectedId="replacement_appliances"
        onChange={onChange}
      />,
    );
    expect(
      screen.getByText("Furniture & appliances · Replacement appliances"),
    ).toBeTruthy();
    expect(
      screen.queryByText(/Replacement of Domestic Items Relief/),
    ).toBeNull();
    rerender(
      <CategorySelector
        categories={available}
        transactionType="income"
        selectedId="insurance_proceeds"
        onChange={onChange}
      />,
    );
    expect(
      screen.getByText(
        "Other property income · Insurance recoveries (revenue)",
      ),
    ).toBeTruthy();
    expect(
      screen.queryByText(/Insurance compensation relating to capital assets/),
    ).toBeNull();
  });
});
