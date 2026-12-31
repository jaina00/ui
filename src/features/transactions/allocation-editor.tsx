"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CategorySelector } from "./category-selector";
import type { TransactionCategory, TransactionType } from "./api";
import { formatMoney, penniesToDecimal } from "./money";

export type AllocationDraft = {
  key: string;
  allocationType: "property" | "personal";
  propertyId: string;
  categoryId: string;
  amount: string;
};

export type AllocationErrors = Partial<
  Record<"propertyId" | "categoryId" | "amount", string>
>;

type AllocationEditorProps = {
  rows: AllocationDraft[];
  rowErrors: AllocationErrors[];
  showErrors: (key: string, field: keyof AllocationErrors) => boolean;
  onTouched: (key: string, field: keyof AllocationErrors) => void;
  onChange: (index: number, change: Partial<AllocationDraft>) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
  transactionType: TransactionType;
  categories: TransactionCategory[];
  properties: { id: string; addressLine1: string; postcode?: string | null }[];
  transactionAmount: bigint | null;
  propertyAmount: bigint;
  personalAmount: bigint;
  remaining: bigint | null;
  totalError?: string;
};

export function AllocationEditor({
  rows,
  rowErrors,
  showErrors,
  onTouched,
  onChange,
  onAdd,
  onRemove,
  transactionType,
  categories,
  properties,
  transactionAmount,
  propertyAmount,
  personalAmount,
  remaining,
  totalError,
}: AllocationEditorProps) {
  const allocated = propertyAmount + personalAmount;
  const progress =
    transactionAmount && transactionAmount > BigInt(0)
      ? Number(
          (allocated * BigInt(100)) /
            (allocated > transactionAmount ? allocated : transactionAmount),
        )
      : 0;

  return (
    <section className="space-y-4" aria-label="Transaction allocations">
      {rows.map((row, index) => {
        const errors = rowErrors[index] ?? {};
        const fieldError = (field: keyof AllocationErrors) =>
          showErrors(row.key, field) ? errors[field] : undefined;
        return (
          <div
            key={row.key}
            className="border-app-border space-y-3 rounded-xl border p-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Allocation {index + 1}</h3>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove allocation ${index + 1}`}
                onClick={() => onRemove(index)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </div>
            {transactionType === "expense" && (
              <div className="space-y-1.5">
                <label htmlFor={`allocation-type-${row.key}`}>
                  <FormFieldLabel required>Allocation type</FormFieldLabel>
                </label>
                <NativeSelect
                  id={`allocation-type-${row.key}`}
                  value={row.allocationType}
                  onChange={(event) =>
                    onChange(index, {
                      allocationType: event.target
                        .value as AllocationDraft["allocationType"],
                      propertyId: "",
                      categoryId: "",
                    })
                  }
                >
                  <option value="property">Property expense</option>
                  <option value="personal">Personal expense</option>
                </NativeSelect>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {row.allocationType === "property" && (
                <div className="space-y-1.5">
                  <label htmlFor={`allocation-property-${row.key}`}>
                    <FormFieldLabel required>Property</FormFieldLabel>
                  </label>
                  <NativeSelect
                    id={`allocation-property-${row.key}`}
                    required
                    aria-required
                    aria-invalid={!!fieldError("propertyId")}
                    aria-describedby={
                      fieldError("propertyId")
                        ? `allocation-property-error-${row.key}`
                        : undefined
                    }
                    value={row.propertyId}
                    onBlur={() => onTouched(row.key, "propertyId")}
                    onChange={(event) =>
                      onChange(index, { propertyId: event.target.value })
                    }
                  >
                    <option value="">Select a property</option>
                    {properties.map((property) => (
                      <option key={property.id} value={property.id}>
                        {[property.addressLine1, property.postcode]
                          .filter(Boolean)
                          .join(", ")}
                      </option>
                    ))}
                  </NativeSelect>
                  <FormFieldError id={`allocation-property-error-${row.key}`}>
                    {fieldError("propertyId")}
                  </FormFieldError>
                </div>
              )}
              <div className="space-y-1.5">
                <label htmlFor={`allocation-amount-${row.key}`}>
                  <FormFieldLabel required>
                    Allocation amount (GBP)
                  </FormFieldLabel>
                </label>
                <Input
                  id={`allocation-amount-${row.key}`}
                  required
                  inputMode="decimal"
                  placeholder="0.00"
                  value={row.amount}
                  aria-required
                  aria-invalid={!!fieldError("amount")}
                  aria-describedby={
                    fieldError("amount")
                      ? `allocation-amount-error-${row.key}`
                      : undefined
                  }
                  onBlur={() => onTouched(row.key, "amount")}
                  onChange={(event) =>
                    onChange(index, { amount: event.target.value })
                  }
                />
                <FormFieldError id={`allocation-amount-error-${row.key}`}>
                  {fieldError("amount")}
                </FormFieldError>
              </div>
            </div>
            {row.allocationType === "property" && (
              <fieldset
                className="space-y-1.5"
                aria-invalid={!!fieldError("categoryId")}
                aria-describedby={
                  fieldError("categoryId")
                    ? `allocation-category-error-${row.key}`
                    : undefined
                }
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget))
                    onTouched(row.key, "categoryId");
                }}
              >
                <legend>
                  <FormFieldLabel required>Category</FormFieldLabel>
                </legend>
                <CategorySelector
                  categories={categories}
                  transactionType={transactionType}
                  selectedId={row.categoryId}
                  onChange={(categoryId) => onChange(index, { categoryId })}
                />
                <FormFieldError id={`allocation-category-error-${row.key}`}>
                  {fieldError("categoryId")}
                </FormFieldError>
              </fieldset>
            )}
          </div>
        );
      })}
      <Button type="button" variant="outline" onClick={onAdd}>
        <Plus className="size-4" aria-hidden="true" /> Add allocation
      </Button>
      <div className="border-app-border space-y-2 border-t pt-4 text-sm">
        <h3 className="font-semibold">Allocation summary</h3>
        <SummaryLine label="Transaction amount" amount={transactionAmount} />
        <SummaryLine
          label={
            transactionType === "income"
              ? "Property income"
              : "Property expenses"
          }
          amount={propertyAmount}
        />
        {transactionType === "expense" && personalAmount > BigInt(0) && (
          <SummaryLine label="Personal expenses" amount={personalAmount} />
        )}
        <SummaryLine label="Remaining to allocate" amount={remaining} />
        <div
          role="progressbar"
          aria-label="Allocation progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="bg-app-subtle h-1.5 overflow-hidden rounded-full"
        >
          <div
            className="bg-app-accent h-full rounded-full"
            style={{ width: `${progress}%` }}
          />
        </div>
        {remaining === BigInt(0) &&
          transactionAmount !== null &&
          transactionAmount > BigInt(0) && (
            <p className="text-xs text-green-700">Fully allocated</p>
          )}
        {totalError && (
          <p role="alert" className="text-destructive text-xs">
            {totalError}
          </p>
        )}
      </div>
    </section>
  );
}

function SummaryLine({
  label,
  amount,
}: {
  label: string;
  amount: bigint | null;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-app-secondary">{label}</span>
      <span className="tabular-nums">
        {amount === null ? "—" : formatMoney(penniesToDecimal(amount))}
      </span>
    </div>
  );
}
