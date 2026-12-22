"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  searchAddresses,
  type AddressSuggestion,
  type MortgageInput,
  type PropertyDetails,
} from "./api";

const labelClass = "text-app-foreground block text-sm font-medium";
const selectClass =
  "border-app-border bg-background text-app-foreground mt-1.5 h-10 w-full rounded-lg border px-3 text-sm";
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
  lender: null,
  repaymentType: null,
  dealEndMonth: null,
  dealEndYear: null,
};

export function DetailsFields({
  value,
  onChange,
}: {
  value: PropertyDetails;
  onChange: (value: PropertyDetails) => void;
}) {
  const [lookup, setLookup] = useState("");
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
        Property location
        <select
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
        <label className={labelClass}>
          Jurisdiction
          <select
            className={selectClass}
            value={value.jurisdiction || ""}
            onChange={(event) =>
              change(
                "jurisdiction",
                (event.target.value as PropertyDetails["jurisdiction"]) || null,
              )
            }
          >
            <option value="">Select jurisdiction</option>
            <option value="england_wales">England and Wales</option>
            <option value="scotland">Scotland</option>
            <option value="northern_ireland">Northern Ireland</option>
          </select>
        </label>
      ) : (
        <label className={labelClass}>
          Country
          <Input
            className={fieldClass}
            value={value.country || ""}
            onChange={(event) => change("country", event.target.value)}
            required
          />
        </label>
      )}
      <label className={labelClass}>
        Property name or reference (optional)
        <Input
          className={fieldClass}
          value={value.name || ""}
          onChange={(event) => change("name", event.target.value || null)}
        />
      </label>
      <label className={labelClass}>
        Property type
        <select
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
            Search for an address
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
      <label className={labelClass}>
        Address line 1
        <Input
          className={fieldClass}
          value={value.addressLine1}
          onChange={(event) => change("addressLine1", event.target.value)}
          required
        />
      </label>
      <label className={labelClass}>
        Address line 2 (optional)
        <Input
          className={fieldClass}
          value={value.addressLine2 || ""}
          onChange={(event) =>
            change("addressLine2", event.target.value || null)
          }
        />
      </label>
      <label className={labelClass}>
        Town or city
        <Input
          className={fieldClass}
          value={value.townCity || ""}
          onChange={(event) => change("townCity", event.target.value || null)}
        />
      </label>
      <label className={labelClass}>
        County or region (optional)
        <Input
          className={fieldClass}
          value={value.countyRegion || ""}
          onChange={(event) =>
            change("countyRegion", event.target.value || null)
          }
        />
      </label>
      <label className={labelClass}>
        {value.location === "uk"
          ? "Postcode"
          : "Postcode or postal code (if applicable)"}
        <Input
          className={fieldClass}
          value={value.postcode || ""}
          onChange={(event) => change("postcode", event.target.value || null)}
          required={value.location === "uk"}
        />
      </label>
      {value.location === "uk" && (
        <label className={labelClass}>
          Tenure (optional)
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
  onChange,
  onAnswer,
}: {
  value: MortgageInput;
  answered: boolean;
  onChange: (value: MortgageInput) => void;
  onAnswer: (value: boolean) => void;
}) {
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="text-app-foreground text-sm font-medium">
          Is there a mortgage on the property?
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
      {answered && value.hasMortgage && (
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={labelClass}>
            Lender (optional)
            <Input
              className={fieldClass}
              list="property-lenders"
              value={value.lender || ""}
              onChange={(event) =>
                onChange({ ...value, lender: event.target.value || null })
              }
              placeholder="Enter lender"
            />
            <datalist id="property-lenders">
              <option value="Barclays" />
              <option value="Halifax" />
              <option value="HSBC" />
              <option value="Nationwide" />
              <option value="NatWest" />
              <option value="Santander" />
            </datalist>
          </label>
          <label className={labelClass}>
            Mortgage repayment type
            <select
              className={selectClass}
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
              Current mortgage deal end date (optional)
            </p>
            <p className="text-app-secondary mt-1 text-xs">
              Add the date your current mortgage deal ends to help you keep
              track of future remortgaging opportunities.
            </p>
            <div className="mt-2 flex gap-3">
              <label className="text-app-secondary text-xs">
                Month
                <select
                  className={selectClass}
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
                  <option value="">Month</option>
                  {Array.from({ length: 12 }, (_, index) => (
                    <option key={index + 1} value={index + 1}>
                      {new Intl.DateTimeFormat("en-GB", {
                        month: "long",
                      }).format(new Date(2027, index, 1))}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-app-secondary text-xs">
                Year
                <Input
                  className={fieldClass}
                  type="number"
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
                  placeholder="Year"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
