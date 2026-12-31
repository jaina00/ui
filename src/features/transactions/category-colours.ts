import type { CSSProperties } from "react";

const colourNames: Record<string, string> = {
  rental_income: "rental-income",
  other_property_income: "other-property-income",
  maintenance: "maintenance",
  insurance: "insurance",
  mortgage_finance: "mortgage-finance",
  professional_fees: "professional-fees",
  bills_utilities: "bills-utilities",
  safety_compliance: "safety-compliance",
  travel_transport: "travel-transport",
  furniture_appliances: "furniture-appliances",
  services_staffing: "services-staffing",
  capital_expenditure: "capital-expenditure",
  other_expenses: "other-expenses",
};

export function categoryColour(code: string): CSSProperties {
  const name = colourNames[code];
  if (!name) return {};
  return {
    backgroundColor: `var(--category-${name}-bg)`,
    borderColor: `var(--category-${name}-border)`,
    color: `var(--category-${name}-text)`,
  };
}

export function categoryPanelColour(code: string): CSSProperties {
  const name = colourNames[code];
  if (!name) return {};
  return {
    backgroundColor: `color-mix(in srgb, var(--category-${name}-bg) 25%, var(--card) 75%)`,
  };
}
