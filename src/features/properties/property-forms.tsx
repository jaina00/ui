"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import {
  searchAddresses,
  type AddressSuggestion,
  type MortgageInput,
  type MortgageRecord,
  type PropertyDetails,
} from "./api";

const labelClass = "text-app-foreground block text-sm font-semibold";
const selectClass =
  "border-app-border bg-background text-app-foreground aria-invalid:border-destructive mt-1.5 h-10 w-full rounded-lg border px-3 text-sm";
const fieldClass = "mt-1.5";

export const emptyDetails: PropertyDetails = {
  location: "uk",
  jurisdiction: null,
  country: null,
  name: null,
  addressLine1: "",
  addressLine2: null,
  townCity: null,
  countyRegion: null,
  postcode: null,
  propertyType: "residential",
  tenure: null,
};
export const emptyMortgage: MortgageInput = {
  hasMortgage: false,
  existingMortgageId: null,
  lender: null,
  repaymentType: null,
  dealEndMonth: null,
  dealEndYear: null,
};

export function detailsValidationMessage(value: PropertyDetails): string {
  return !value.addressLine1.trim() ||
    (value.location === "uk" &&
      (!value.postcode?.trim() || !value.jurisdiction)) ||
    (value.location === "overseas" && !value.country?.trim())
    ? "Complete the required property details."
    : "";
}

export function mortgageValidationMessage(
  value: MortgageInput,
  answered: boolean,
): string {
  if (!answered) return "Choose whether the property has a mortgage.";
  if (value.hasMortgage && value.existingMortgageId === "")
    return "Choose an existing mortgage.";
  if (value.hasMortgage && value.existingMortgageId !== null) return "";
  if (value.hasMortgage && !value.existingMortgageId && !value.repaymentType)
    return "Choose a mortgage repayment type.";
  if (Boolean(value.dealEndMonth) !== Boolean(value.dealEndYear))
    return "Enter both month and year for the mortgage deal end date.";
  if (
    value.dealEndYear !== null &&
    (!Number.isInteger(value.dealEndYear) ||
      value.dealEndYear < 1900 ||
      value.dealEndYear > 2200)
  )
    return "Enter a valid mortgage deal end year.";
  return "";
}

export function DetailsFields({
  value,
  onChange,
}: {
  value: PropertyDetails;
  onChange: (value: PropertyDetails) => void;
}) {
  const [lookup, setLookup] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (field: string) =>
    setTouched((current) => ({ ...current, [field]: true }));
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [lookupState, setLookupState] = useState<
    "idle" | "loading" | "empty" | "error"
  >("idle");
  useEffect(() => {
    if (value.location !== "uk" || lookup.trim().length < 3) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLookupState("loading");
      searchAddresses(lookup.trim())
        .then((result) => {
          if (!active) return;
          setSuggestions(result.addresses);
          setLookupState(result.addresses.length ? "idle" : "empty");
        })
        .catch(() => {
          if (active) {
            setSuggestions([]);
            setLookupState("error");
          }
        });
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [lookup, value.location]);
  const change = <K extends keyof PropertyDetails>(
    key: K,
    next: PropertyDetails[K],
  ) => onChange({ ...value, [key]: next });
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <label className={labelClass}>
        <FormFieldLabel required>Property location</FormFieldLabel>
        <select
          required
          className={selectClass}
          value={value.location}
          onChange={(event) => {
            setLookup("");
            setSuggestions([]);
            setLookupState("idle");
            onChange({
              ...value,
              location: event.target.value as PropertyDetails["location"],
              country: null,
              jurisdiction: null,
              tenure: null,
            });
          }}
        >
          <option value="uk">UK</option>
          <option value="overseas">Overseas</option>
        </select>
      </label>
      {value.location === "uk" ? (
        <div>
          <label className={labelClass}>
            <FormFieldLabel required>Jurisdiction</FormFieldLabel>
            <select
              className={selectClass}
              required
              aria-invalid={touched.jurisdiction && !value.jurisdiction}
              aria-describedby={
                touched.jurisdiction && !value.jurisdiction
                  ? "jurisdiction-error"
                  : undefined
              }
              onBlur={() => touch("jurisdiction")}
              value={value.jurisdiction || ""}
              onChange={(event) =>
                change(
                  "jurisdiction",
                  (event.target.value as PropertyDetails["jurisdiction"]) ||
                    null,
                )
              }
            >
              <option value="">Select jurisdiction</option>
              <option value="england_wales">England and Wales</option>
              <option value="scotland">Scotland</option>
              <option value="northern_ireland">Northern Ireland</option>
            </select>
          </label>
          <FormFieldError id="jurisdiction-error">
            {touched.jurisdiction && !value.jurisdiction
              ? "Select a jurisdiction."
              : undefined}
          </FormFieldError>
        </div>
      ) : (
        <div>
          <label className={labelClass}>
            <FormFieldLabel required>Country</FormFieldLabel>
            <Input
              className={fieldClass}
              value={value.country || ""}
              onChange={(event) => change("country", event.target.value)}
              onBlur={() => touch("country")}
              aria-invalid={touched.country && !value.country?.trim()}
              aria-describedby={
                touched.country && !value.country?.trim()
                  ? "country-error"
                  : undefined
              }
              required
            />
          </label>
          <FormFieldError id="country-error">
            {touched.country && !value.country?.trim()
              ? "Enter a country."
              : undefined}
          </FormFieldError>
        </div>
      )}
      <label className={labelClass}>
        <FormFieldLabel optional>Property name or reference</FormFieldLabel>
        <Input
          className={fieldClass}
          value={value.name || ""}
          onChange={(event) => change("name", event.target.value || null)}
        />
      </label>
      <label className={labelClass}>
        <FormFieldLabel required>Property type</FormFieldLabel>
        <select
          required
          className={selectClass}
          value={value.propertyType}
          onChange={(event) =>
            change(
              "propertyType",
              event.target.value as PropertyDetails["propertyType"],
            )
          }
        >
          <option value="residential">Residential</option>
          <option value="commercial">Commercial</option>
          <option value="mixed_use">Mixed use</option>
        </select>
      </label>
      {value.location === "uk" && (
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="address-search">
            <FormFieldLabel optional>Search for an address</FormFieldLabel>
          </label>
          <div className="relative mt-1.5">
            <Search
              aria-hidden="true"
              className="text-app-secondary absolute top-3 left-3 size-4"
            />
            <Input
              id="address-search"
              className="pl-9"
              value={lookup}
              onChange={(event) => {
                setLookup(event.target.value);
                setSuggestions([]);
                setLookupState("idle");
              }}
              placeholder="Postcode, street, or house number and street"
              autoComplete="off"
            />
          </div>
          {lookupState === "loading" && (
            <p role="status" className="text-app-secondary mt-1 text-xs">
              Searching addresses…
            </p>
          )}
          {lookupState === "empty" && (
            <p className="text-app-secondary mt-1 text-xs">
              No matching addresses. Enter the address manually below.
            </p>
          )}
          {lookupState === "error" && (
            <p role="alert" className="text-app-secondary mt-1 text-xs">
              Address search is unavailable. Enter the address manually below.
            </p>
          )}
          {suggestions.length > 0 && (
            <ul
              aria-label="Matching addresses"
              className="border-app-border bg-card mt-1 max-h-52 overflow-y-auto rounded-lg border"
            >
              {suggestions.map((address) => (
                <li key={address.id}>
                  <button
                    type="button"
                    className="hover:bg-app-subtle focus-visible:bg-app-subtle w-full px-3 py-2 text-left text-sm"
                    onClick={() => {
                      onChange({
                        ...value,
                        addressLine1: address.addressLine1,
                        addressLine2: address.addressLine2,
                        townCity: address.townCity,
                        countyRegion: address.countyRegion,
                        postcode: address.postcode,
                      });
                      setLookup("");
                      setSuggestions([]);
                    }}
                  >
                    {address.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <p className="text-app-secondary -mb-2 text-xs sm:col-span-2">
        Review or enter the address manually.
      </p>
      <div>
        <label className={labelClass}>
          <FormFieldLabel required>Address line 1</FormFieldLabel>
          <Input
            className={fieldClass}
            value={value.addressLine1}
            onChange={(event) => change("addressLine1", event.target.value)}
            onBlur={() => touch("addressLine1")}
            aria-invalid={touched.addressLine1 && !value.addressLine1.trim()}
            aria-describedby={
              touched.addressLine1 && !value.addressLine1.trim()
                ? "address-line-1-error"
                : undefined
            }
            required
          />
        </label>
        <FormFieldError id="address-line-1-error">
          {touched.addressLine1 && !value.addressLine1.trim()
            ? "Enter an address."
            : undefined}
        </FormFieldError>
      </div>
      <label className={labelClass}>
        <FormFieldLabel optional>Address line 2</FormFieldLabel>
        <Input
          className={fieldClass}
          value={value.addressLine2 || ""}
          onChange={(event) =>
            change("addressLine2", event.target.value || null)
          }
        />
      </label>
      <label className={labelClass}>
        <FormFieldLabel optional>Town or city</FormFieldLabel>
        <Input
          className={fieldClass}
          value={value.townCity || ""}
          onChange={(event) => change("townCity", event.target.value || null)}
        />
      </label>
      <label className={labelClass}>
        <FormFieldLabel optional>County or region</FormFieldLabel>
        <Input
          className={fieldClass}
          value={value.countyRegion || ""}
          onChange={(event) =>
            change("countyRegion", event.target.value || null)
          }
        />
      </label>
      <div>
        <label className={labelClass}>
          <FormFieldLabel
            required={value.location === "uk"}
            optional={value.location !== "uk"}
          >
            {value.location === "uk" ? "Postcode" : "Postcode or postal code"}
          </FormFieldLabel>
          <Input
            className={fieldClass}
            aria-label={
              value.location === "uk" ? "Postcode" : "Postcode or postal code"
            }
            value={value.postcode || ""}
            onChange={(event) => change("postcode", event.target.value || null)}
            onBlur={() => touch("postcode")}
            aria-invalid={
              value.location === "uk" &&
              touched.postcode &&
              !value.postcode?.trim()
            }
            aria-describedby={
              value.location === "uk" &&
              touched.postcode &&
              !value.postcode?.trim()
                ? "postcode-error"
                : undefined
            }
            required={value.location === "uk"}
          />
        </label>
        <FormFieldError id="postcode-error">
          {value.location === "uk" &&
          touched.postcode &&
          !value.postcode?.trim()
            ? "Enter a postcode."
            : undefined}
        </FormFieldError>
      </div>
      {value.location === "uk" && (
        <label className={labelClass}>
          <FormFieldLabel optional>Tenure</FormFieldLabel>
          <select
            className={selectClass}
            value={value.tenure || ""}
            onChange={(event) =>
              change(
                "tenure",
                (event.target.value as PropertyDetails["tenure"]) || null,
              )
            }
          >
            <option value="">Select tenure</option>
            <option value="freehold">Freehold</option>
            <option value="leasehold">Leasehold</option>
            <option value="other">Other</option>
          </select>
        </label>
      )}
    </div>
  );
}

export function MortgageFields({
  value,
  answered,
  existingMortgages = [],
  showMortgageQuestion = true,
  onChange,
  onAnswer,
}: {
  value: MortgageInput;
  answered: boolean;
  existingMortgages?: MortgageRecord[];
  showMortgageQuestion?: boolean;
  onChange: (value: MortgageInput) => void;
  onAnswer: (value: boolean) => void;
}) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [mortgageSearch, setMortgageSearch] = useState("");
  const touch = (field: string) =>
    setTouched((current) => ({ ...current, [field]: true }));
  const invalidYear =
    value.dealEndYear !== null &&
    (!Number.isInteger(value.dealEndYear) ||
      value.dealEndYear < 1900 ||
      value.dealEndYear > 2200);
  return (
    <div className="space-y-6">
      {showMortgageQuestion && (
        <fieldset>
          <legend className="text-app-foreground text-sm font-semibold">
            <FormFieldLabel required>
              Is there a mortgage on the property?
            </FormFieldLabel>
          </legend>
          <div className="mt-3 flex gap-3">
            {([true, false] as const).map((choice) => (
              <label
                key={String(choice)}
                className={`border-app-border flex min-w-28 items-center gap-2 rounded-lg border px-4 py-3 text-sm ${answered && value.hasMortgage === choice ? "bg-app-selected border-app-accent" : ""}`}
              >
                <input
                  type="radio"
                  name="has-mortgage"
                  checked={answered && value.hasMortgage === choice}
                  onChange={() => {
                    onAnswer(true);
                    onChange(
                      choice
                        ? { ...value, hasMortgage: true }
                        : { ...emptyMortgage },
                    );
                  }}
                />
                {choice ? "Yes" : "No"}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {answered && value.hasMortgage && existingMortgages.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="text-app-foreground text-sm font-semibold">
            Mortgage arrangement <span className="text-destructive">*</span>
          </legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="mortgage-arrangement"
              checked={value.existingMortgageId === null}
              onChange={() => onChange({ ...emptyMortgage, hasMortgage: true })}
            />
            Add a new mortgage
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="mortgage-arrangement"
              checked={value.existingMortgageId !== null}
              onChange={() =>
                onChange({
                  ...emptyMortgage,
                  hasMortgage: true,
                  existingMortgageId: "",
                })
              }
            />
            Link to an existing mortgage
          </label>
          <p className="text-app-secondary text-xs">
            For portfolio mortgages where multiple properties are secured under
            the same mortgage.
          </p>
        </fieldset>
      )}
      {answered && value.hasMortgage && value.existingMortgageId !== null && (
        <div className="space-y-2">
          <label className={labelClass} htmlFor="mortgage-search">
            Search existing mortgages
          </label>
          <Input
            id="mortgage-search"
            value={mortgageSearch}
            onChange={(event) => setMortgageSearch(event.target.value)}
            placeholder="Search by property address or lender"
          />
          <div className="border-app-border max-h-48 overflow-auto rounded-lg border">
            {existingMortgages
              .filter((mortgage) =>
                `${mortgage.properties.map((property) => property.addressLine1).join(" ")} ${mortgage.lender || ""}`
                  .toLowerCase()
                  .includes(mortgageSearch.toLowerCase()),
              )
              .map((mortgage) => (
                <button
                  key={mortgage.id}
                  type="button"
                  aria-pressed={value.existingMortgageId === mortgage.id}
                  className={`hover:bg-app-subtle block w-full px-3 py-2 text-left text-sm ${value.existingMortgageId === mortgage.id ? "bg-app-selected" : ""}`}
                  onClick={() =>
                    onChange({
                      ...emptyMortgage,
                      hasMortgage: true,
                      existingMortgageId: mortgage.id,
                    })
                  }
                >
                  <span className="block">
                    {mortgage.properties[0]?.addressLine1 ||
                      "Unlinked mortgage"}
                    {mortgage.properties.length > 1
                      ? ` + ${mortgage.properties.length - 1} more`
                      : ""}
                  </span>
                  <span className="text-app-secondary text-xs">
                    {mortgage.lender ? `${mortgage.lender} · ` : ""}
                    {mortgage.repaymentType.replaceAll("_", " ")}
                  </span>
                </button>
              ))}
          </div>
        </div>
      )}
      {answered && value.hasMortgage && value.existingMortgageId === null && (
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={labelClass}>
            <FormFieldLabel>
              Lender{" "}
              <span className="text-muted-foreground font-normal">
                (Optional)
              </span>
            </FormFieldLabel>
            <Input
              className={fieldClass}
              type="text"
              value={value.lender || ""}
              onChange={(event) =>
                onChange({ ...value, lender: event.target.value || null })
              }
              onBlur={() =>
                onChange({ ...value, lender: value.lender?.trim() || null })
              }
              placeholder="e.g. Halifax"
            />
          </label>
          <div>
            <label className={labelClass}>
              <FormFieldLabel required>Mortgage type</FormFieldLabel>
              <select
                className={selectClass}
                required
                aria-invalid={touched.repaymentType && !value.repaymentType}
                aria-describedby={
                  touched.repaymentType && !value.repaymentType
                    ? "repayment-type-error"
                    : undefined
                }
                onBlur={() => touch("repaymentType")}
                value={value.repaymentType || ""}
                onChange={(event) =>
                  onChange({
                    ...value,
                    repaymentType:
                      (event.target.value as MortgageInput["repaymentType"]) ||
                      null,
                  })
                }
              >
                <option value="">Select repayment type</option>
                <option value="interest_only">Interest-only</option>
                <option value="capital_repayment">Capital repayment</option>
                <option value="part_and_part">
                  Part repayment and part interest-only
                </option>
              </select>
            </label>
            <FormFieldError id="repayment-type-error">
              {touched.repaymentType && !value.repaymentType
                ? "Select a repayment type."
                : undefined}
            </FormFieldError>
          </div>
          {value.repaymentType && value.repaymentType !== "interest_only" && (
            <div className="bg-app-subtle rounded-lg p-4 text-sm sm:col-span-2">
              <p className="font-medium">Recording mortgage interest</p>
              <p className="text-app-secondary mt-1">
                For tax reporting, you will need to enter the actual interest
                amounts from your mortgage statements, rather than the full
                mortgage payments. Capital repayments are not allowable
                expenses.
              </p>
            </div>
          )}
          <div className="sm:col-span-2">
            <p className={labelClass}>
              <FormFieldLabel optional>Mortgage deal end date</FormFieldLabel>
            </p>
            <p className="text-app-secondary mt-1 text-xs">
              When your current mortgage deal ends, if applicable.
            </p>
            <div className="mt-2 flex items-start gap-3">
              <div>
                <label className="block">
                  <FormFieldLabel required={!!value.dealEndYear}>
                    Month
                  </FormFieldLabel>
                  <select
                    className={selectClass}
                    required={!!value.dealEndYear}
                    aria-invalid={
                      !!value.dealEndYear &&
                      touched.dealEndMonth &&
                      !value.dealEndMonth
                    }
                    aria-describedby={
                      !!value.dealEndYear &&
                      touched.dealEndMonth &&
                      !value.dealEndMonth
                        ? "deal-month-error"
                        : undefined
                    }
                    onBlur={() => touch("dealEndMonth")}
                    value={value.dealEndMonth || ""}
                    onChange={(event) =>
                      onChange({
                        ...value,
                        dealEndMonth: event.target.value
                          ? Number(event.target.value)
                          : null,
                      })
                    }
                  >
                    <option value="">MM</option>
                    {Array.from({ length: 12 }, (_, index) => (
                      <option key={index + 1} value={index + 1}>
                        {new Intl.DateTimeFormat("en-GB", {
                          month: "long",
                        }).format(new Date(2027, index, 1))}
                      </option>
                    ))}
                  </select>
                </label>
                <FormFieldError id="deal-month-error">
                  {!!value.dealEndYear &&
                  touched.dealEndMonth &&
                  !value.dealEndMonth
                    ? "Select a month."
                    : undefined}
                </FormFieldError>
              </div>
              <span
                aria-hidden="true"
                className="text-app-secondary mt-8 text-sm"
              >
                /
              </span>
              <div>
                <label className="block">
                  <FormFieldLabel required={!!value.dealEndMonth}>
                    Year
                  </FormFieldLabel>
                  <Input
                    className={fieldClass}
                    type="number"
                    required={!!value.dealEndMonth}
                    aria-invalid={
                      touched.dealEndYear &&
                      ((!!value.dealEndMonth && !value.dealEndYear) ||
                        invalidYear)
                    }
                    aria-describedby={
                      touched.dealEndYear &&
                      ((!!value.dealEndMonth && !value.dealEndYear) ||
                        invalidYear)
                        ? "deal-year-error"
                        : undefined
                    }
                    onBlur={() => touch("dealEndYear")}
                    min="1900"
                    max="2200"
                    value={value.dealEndYear || ""}
                    onChange={(event) =>
                      onChange({
                        ...value,
                        dealEndYear: event.target.value
                          ? Number(event.target.value)
                          : null,
                      })
                    }
                    placeholder="YYYY"
                  />
                </label>
                <FormFieldError id="deal-year-error">
                  {touched.dealEndYear &&
                  ((!!value.dealEndMonth && !value.dealEndYear) || invalidYear)
                    ? invalidYear
                      ? "Enter a year between 1900 and 2200."
                      : "Enter a year."
                    : undefined}
                </FormFieldError>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
