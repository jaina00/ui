import type { ManagedOwnerInput } from "./api";

export type OwnerField = "ownerType" | "firstName" | "lastName" | "companyName";
export type OwnerErrors = Partial<Record<OwnerField, string>>;

export function validateOwnerInput(input: ManagedOwnerInput): OwnerErrors {
  const errors: OwnerErrors = {};
  if (input.ownerType !== "individual" && input.ownerType !== "company") {
    errors.ownerType = "Select an owner type.";
  } else if (input.ownerType === "individual") {
    if (!input.firstName?.trim()) errors.firstName = "Enter a first name.";
    if (!input.lastName?.trim()) errors.lastName = "Enter a last name.";
  } else if (!input.companyName?.trim()) {
    errors.companyName = "Enter a company name.";
  }
  return errors;
}
