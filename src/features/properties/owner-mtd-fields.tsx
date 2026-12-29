import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { RefObject } from "react";
import type { ManagedOwnerInput } from "./api";

export function OwnerMtdFields({
  value,
  accountLinked,
  emailError,
  emailInputRef,
  idPrefix,
  onChange,
  onEmailBlur,
}: {
  value: ManagedOwnerInput;
  accountLinked: boolean;
  emailError?: string;
  emailInputRef: RefObject<HTMLInputElement | null>;
  idPrefix: string;
  onChange: (patch: Partial<ManagedOwnerInput>) => void;
  onEmailBlur: () => void;
}) {
  if (value.ownerType === "company") {
    return (
      <p className="text-app-secondary text-sm">
        Limited companies are not subject to Making Tax Digital for Income Tax.
        You can still record their property ownership and income and expense
        allocations.
      </p>
    );
  }

  return (
    <>
      <fieldset>
        <legend>
          <FormFieldLabel required>
            Will this owner use RealBalance for MTD reporting?
          </FormFieldLabel>
        </legend>
        <div className="mt-2 flex gap-5 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              required
              name={`${idPrefix}-mtd-reporting`}
              checked={value.mtdReportingEnabled === true}
              onChange={() => onChange({ mtdReportingEnabled: true })}
              className="accent-app-accent"
            />
            Yes
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              required
              name={`${idPrefix}-mtd-reporting`}
              checked={value.mtdReportingEnabled === false}
              onChange={() =>
                onChange({
                  mtdReportingEnabled: false,
                  taxInvitationEmail: null,
                })
              }
              className="accent-app-accent"
            />
            No
          </label>
        </div>
      </fieldset>
      {value.mtdReportingEnabled && !accountLinked ? (
        <div>
          <label className="block" htmlFor={`${idPrefix}-tax-email`}>
            <FormFieldLabel required>Email address</FormFieldLabel>
          </label>
          <Input
            id={`${idPrefix}-tax-email`}
            ref={emailInputRef}
            type="email"
            autoComplete="email"
            className="mt-1.5"
            required
            aria-required="true"
            aria-invalid={!!emailError}
            aria-describedby={
              emailError ? `${idPrefix}-tax-email-error` : undefined
            }
            placeholder="Enter owner's email address"
            value={value.taxInvitationEmail ?? ""}
            onBlur={onEmailBlur}
            onChange={(event) =>
              onChange({ taxInvitationEmail: event.target.value })
            }
          />
          <FormFieldError id={`${idPrefix}-tax-email-error`}>
            {emailError}
          </FormFieldError>
          <p className="text-app-secondary mt-1 text-xs">
            Invite this owner to set up their own tax account and manage their
            MTD reporting in RealBalance.
          </p>
        </div>
      ) : value.mtdReportingEnabled ? (
        <p className="text-app-secondary text-sm">
          This owner is already linked to a RealBalance account.
        </p>
      ) : (
        <p className="text-app-secondary text-sm">
          This owner can use other MTD software or their accountant. You can
          invite them to RealBalance at any time.
        </p>
      )}
    </>
  );
}
