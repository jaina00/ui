"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { FormFieldError, FormFieldLabel } from "@/components/ui/form-field";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import { listAllProperties } from "@/features/properties/api";
import { CategorySelector } from "./category-selector";
import {
  createTransaction,
  getTransaction,
  listCategories,
  updateTransaction,
  type TransactionInput,
  type TransactionType,
  type TransactionRecord,
} from "./api";
import { toPennies } from "./money";

const empty = {
  transactionType: "expense" as TransactionType,
  amount: "",
  transactionDate: "",
  propertyId: "",
  categoryId: "",
  supplierOrPayer: "",
  vatAmount: "",
  description: "",
};
type Field = keyof typeof empty;

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function TransactionForm({ id }: { id?: string }) {
  const workspace = useWorkspaceSelection();
  const existing = useQuery({
    queryKey: ["transaction", workspace?.id, id],
    queryFn: () => getTransaction(workspace!.id, id!),
    enabled: !!workspace && !!id,
  });
  if (id && existing.isPending)
    return (
      <main className="mx-auto max-w-3xl px-5 py-9">
        <p role="status">Loading transaction…</p>
      </main>
    );
  if (id && (existing.error || !existing.data))
    return (
      <main className="mx-auto max-w-3xl px-5 py-9">
        <p role="alert">Unable to load transaction.</p>
      </main>
    );
  return (
    <TransactionEditor
      key={`${workspace?.id}:${id ?? "new"}`}
      id={id}
      existingRecord={existing.data}
    />
  );
}

function TransactionEditor({
  id,
  existingRecord,
}: {
  id?: string;
  existingRecord?: TransactionRecord;
}) {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() => {
    if (!existingRecord) return empty;
    const one =
      existingRecord.allocations.length === 1 &&
      existingRecord.allocationStatus === "fully_allocated"
        ? existingRecord.allocations[0]
        : null;
    return {
      transactionType: existingRecord.transactionType,
      amount: existingRecord.amount,
      transactionDate: existingRecord.transactionDate,
      propertyId: one?.propertyId ?? "",
      categoryId: one?.categoryId ?? "",
      supplierOrPayer: existingRecord.supplierOrPayer ?? "",
      vatAmount: existingRecord.vatAmount ?? "",
      description: existingRecord.description ?? "",
    };
  });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const categories = useQuery({
    queryKey: ["transaction-categories"],
    queryFn: listCategories,
  });
  const properties = useQuery({
    queryKey: ["properties", workspaceId],
    queryFn: () => listAllProperties(workspaceId!),
    enabled: !!workspaceId,
  });
  const complex =
    !!existingRecord &&
    (existingRecord.allocations.length !== 1 ||
      existingRecord.allocationStatus !== "fully_allocated");
  const amount = toPennies(form.amount);
  const vat = form.vatAmount.trim() ? toPennies(form.vatAmount) : BigInt(0);
  const existingAllocated = existingRecord
    ? toPennies(existingRecord.allocatedAmount)
    : BigInt(0);
  const errors: Partial<Record<Field, string>> = {
    ...(!amount || amount <= BigInt(0) || amount > BigInt("999999999999999999")
      ? {
          amount:
            "Enter an amount greater than zero with up to two decimal places.",
        }
      : {}),
    ...(complex &&
    amount !== null &&
    existingAllocated !== null &&
    amount < existingAllocated
      ? { amount: "Amount cannot be less than the existing allocations." }
      : {}),
    ...(!validDate(form.transactionDate)
      ? { transactionDate: "Choose a valid transaction date." }
      : {}),
    ...(vat === null || (amount !== null && vat > amount)
      ? {
          vatAmount:
            "VAT must be no more than the transaction amount, with up to two decimal places.",
        }
      : {}),
    ...(form.supplierOrPayer.trim().length > 200
      ? { supplierOrPayer: "Use 200 characters or fewer." }
      : {}),
    ...(form.description.trim().length > 2000
      ? { description: "Use 2,000 characters or fewer." }
      : {}),
    ...(!complex && !form.propertyId
      ? { propertyId: "Choose a property." }
      : {}),
    ...(!complex && !form.categoryId
      ? { categoryId: "Choose a category." }
      : {}),
  };
  const valid = Object.keys(errors).length === 0 && (!id || !!existingRecord);
  const set = (field: Field, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));
  const fieldError = (field: Field) =>
    touched[field] || submitted ? errors[field] : undefined;
  const save = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: async () => {
      const input: TransactionInput = {
        transactionType: form.transactionType,
        transactionDate: form.transactionDate,
        amount: form.amount.trim(),
        supplierOrPayer: form.supplierOrPayer.trim() || null,
        vatAmount: form.vatAmount.trim() || null,
        description: form.description.trim() || null,
        allocations: complex
          ? existingRecord!.allocations.map((item) => ({
              propertyId: item.propertyId,
              categoryId: item.categoryId,
              amount: item.amount,
            }))
          : [
              {
                propertyId: form.propertyId,
                categoryId: form.categoryId,
                amount: form.amount.trim(),
              },
            ],
      };
      if (id) {
        await updateTransaction(workspaceId!, id, input);
        return id;
      }
      return (await createTransaction(workspaceId!, input)).id;
    },
    onSuccess: (savedId) => {
      void queryClient.invalidateQueries({
        queryKey: ["transactions", workspaceId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["transaction", workspaceId, savedId],
      });
      router.push(`/transactions/${savedId}`);
    },
  });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (valid && !save.isPending) save.mutate();
  };
  const inputField = (
    field: Field,
    label: string,
    options?: { optional?: boolean; type?: string; placeholder?: string },
  ) => (
    <div className="space-y-1.5" key={field}>
      <label htmlFor={field} className="block">
        <FormFieldLabel
          required={!options?.optional}
          optional={options?.optional}
        >
          {label}
        </FormFieldLabel>
      </label>
      <Input
        id={field}
        required={!options?.optional}
        type={options?.type ?? "text"}
        placeholder={options?.placeholder}
        value={form[field]}
        aria-required={!options?.optional}
        aria-invalid={!!fieldError(field)}
        aria-describedby={fieldError(field) ? `${field}-error` : undefined}
        onBlur={() => setTouched((current) => ({ ...current, [field]: true }))}
        onChange={(event) => set(field, event.target.value)}
      />
      <FormFieldError id={`${field}-error`}>{fieldError(field)}</FormFieldError>
    </div>
  );
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-9 sm:px-8">
      <h1 className="text-app-foreground text-[29px] font-medium">
        {id ? "Edit transaction" : "Add transaction"}
      </h1>
      <p className="text-app-secondary mt-1 text-sm">
        Record property income or an expense.
      </p>
      {(categories.error || properties.error) && (
        <p role="alert" className="text-destructive mt-5 text-sm">
          Unable to load transaction details. Please try again.
        </p>
      )}
      <form noValidate onSubmit={submit} className="mt-7 space-y-5">
        <fieldset className="space-y-2">
          <legend>
            <FormFieldLabel required>Transaction type</FormFieldLabel>
          </legend>
          <div className="flex gap-3">
            {(["income", "expense"] as const).map((type) => (
              <label
                key={type}
                className={`flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm ${form.transactionType === type ? "border-app-accent bg-app-subtle" : "border-app-border"}`}
              >
                <input
                  type="radio"
                  name="transactionType"
                  checked={form.transactionType === type}
                  disabled={complex}
                  onChange={() => {
                    set("transactionType", type);
                    set("categoryId", "");
                  }}
                />
                {type === "income" ? "Income" : "Expense"}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          {inputField("amount", "Amount (GBP)", {
            placeholder: "0.00",
            type: "text",
          })}
          {inputField("transactionDate", "Transaction date", {
            type: "date",
          })}
        </div>
        {complex ? (
          <p className="bg-app-subtle rounded-lg p-3 text-sm">
            This transaction has{" "}
            {existingRecord!.allocations.length === 0
              ? "no allocations"
              : "multiple or partial allocations"}
            . Its existing allocations will be preserved when you save.
            Allocation editing will be available in a later phase.
          </p>
        ) : (
          <>
            <div className="space-y-1.5">
              <label htmlFor="transaction-property" className="block">
                <FormFieldLabel required>Property</FormFieldLabel>
              </label>
              <NativeSelect
                id="transaction-property"
                required
                value={form.propertyId}
                aria-required
                aria-invalid={!!fieldError("propertyId")}
                aria-describedby={
                  fieldError("propertyId") ? "property-error" : undefined
                }
                onBlur={() =>
                  setTouched((current) => ({ ...current, propertyId: true }))
                }
                onChange={(event) => set("propertyId", event.target.value)}
              >
                <option value="">Select a property</option>
                {properties.data?.properties.map((property) => (
                  <option key={property.id} value={property.id}>
                    {[property.addressLine1, property.postcode]
                      .filter(Boolean)
                      .join(", ")}
                  </option>
                ))}
              </NativeSelect>
              <FormFieldError id="property-error">
                {fieldError("propertyId")}
              </FormFieldError>
            </div>
            <fieldset
              className="space-y-1.5"
              aria-invalid={!!fieldError("categoryId")}
              aria-describedby={
                fieldError("categoryId") ? "category-error" : undefined
              }
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  setTouched((current) => ({ ...current, categoryId: true }));
              }}
            >
              <legend>
                <FormFieldLabel required>Category</FormFieldLabel>
              </legend>
              <CategorySelector
                categories={categories.data ?? []}
                transactionType={form.transactionType}
                selectedId={form.categoryId}
                onChange={(value) => set("categoryId", value)}
              />
              <FormFieldError id="category-error">
                {fieldError("categoryId")}
              </FormFieldError>
            </fieldset>
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {inputField("supplierOrPayer", "Supplier or payer", {
            optional: true,
          })}
          {inputField("vatAmount", "VAT amount (GBP)", {
            optional: true,
            placeholder: "0.00",
          })}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="transaction-description" className="block">
            <FormFieldLabel optional>Description</FormFieldLabel>
          </label>
          <textarea
            id="transaction-description"
            className="border-app-border focus-visible:ring-app-accent min-h-24 w-full rounded-lg border p-3 text-sm focus-visible:ring-2"
            value={form.description}
            aria-invalid={!!fieldError("description")}
            onBlur={() =>
              setTouched((current) => ({ ...current, description: true }))
            }
            onChange={(event) => set("description", event.target.value)}
          />
          <FormFieldError id="description-error">
            {fieldError("description")}
          </FormFieldError>
        </div>
        {save.error && (
          <p role="alert" className="text-destructive text-sm">
            Unable to save this transaction. Please check your details and try
            again.
          </p>
        )}
        <div className="border-app-border flex justify-end gap-2 border-t pt-4">
          <Link
            href={id ? `/transactions/${id}` : "/transactions"}
            className="border-app-border inline-flex h-10 items-center rounded-lg border px-4 text-sm font-medium"
          >
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={
              !valid ||
              save.isPending ||
              !!categories.error ||
              !!properties.error
            }
          >
            {save.isPending
              ? "Saving…"
              : id
                ? "Save changes"
                : "Add transaction"}
          </Button>
        </div>
      </form>
    </main>
  );
}
