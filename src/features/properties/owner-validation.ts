import type { ManagedOwnerInput } from "./api";

export type OwnerField =
  "ownerType" | "firstName" | "lastName" | "companyName" | "taxInvitationEmail";
export type OwnerErrors = Partial<Record<OwnerField, string>>;

export function validateTaxInvitationEmail(value: string | null | undefined) {
  const email = value?.trim() ?? "";
  if (!email) return "Enter an email address.";
  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Enter a valid email address.";
  }
  return undefined;
}

export function validateOwnerInput(
  input: ManagedOwnerInput,
  accountLinked = false,
): OwnerErrors {
  const errors: OwnerErrors = {};
  if (input.ownerType !== "individual" && input.ownerType !== "company") {
    errors.ownerType = "Select an owner type.";
  } else if (input.ownerType === "individual") {
    if (!input.firstName?.trim()) errors.firstName = "Enter a first name.";
    if (!input.lastName?.trim()) errors.lastName = "Enter a last name.";
    if (
      input.mtdReportingEnabled &&
      !accountLinked &&
      !input.associateWithUser
    ) {
      const emailError = validateTaxInvitationEmail(input.taxInvitationEmail);
      if (emailError) errors.taxInvitationEmail = emailError;
    }
  } else if (!input.companyName?.trim()) {
    errors.companyName = "Enter a company name.";
  }
  return errors;
}
