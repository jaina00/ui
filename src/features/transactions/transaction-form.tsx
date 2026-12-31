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
  AllocationEditor,
  type AllocationDraft,
  type AllocationErrors,
} from "./allocation-editor";
import {
  createTransaction,
  getTransaction,
  listCategories,
  updateTransaction,
  type TransactionInput,
  type TransactionType,
  type TransactionRecord,
} from "./api";
import { penniesToDecimal, toPennies } from "./money";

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
      existingRecord.allocationStatus === "fully_allocated" &&
      existingRecord.allocations[0].allocationType === "property"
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
  const [splitMode, setSplitMode] = useState(
    () =>
      !!existingRecord &&
      (existingRecord.allocations.length !== 1 ||
        existingRecord.allocationStatus !== "fully_allocated" ||
        existingRecord.allocations[0].allocationType !== "property"),
  );
  const [splitWasUsed, setSplitWasUsed] = useState(
    () =>
      !!existingRecord &&
      (existingRecord.allocations.length !== 1 ||
        existingRecord.allocationStatus !== "fully_allocated" ||
        existingRecord.allocations[0].allocationType !== "property"),
  );
  const [allocationDraft, setAllocationDraft] = useState<AllocationDraft[]>(
    () =>
      (existingRecord?.allocations ?? []).map((allocation) => ({
        key: allocation.id,
        allocationType: allocation.allocationType,
        propertyId: allocation.propertyId ?? "",
        categoryId: allocation.categoryId ?? "",
        amount: allocation.amount,
      })),
  );
  const [allocationTouched, setAllocationTouched] = useState<
    Record<string, Partial<Record<keyof AllocationErrors, boolean>>>
  >({});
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
  const amount = toPennies(form.amount);
  const vat = form.vatAmount.trim() ? toPennies(form.vatAmount) : BigInt(0);
  const allocationErrors: AllocationErrors[] = allocationDraft.map(
    (allocation) => {
      const allocationAmount = toPennies(allocation.amount);
      return {
        ...(!allocationAmount || allocationAmount <= BigInt(0)
          ? {
              amount:
                "Enter an allocation amount greater than zero with up to two decimal places.",
            }
          : {}),
        ...(allocation.allocationType === "property" && !allocation.propertyId
          ? { propertyId: "Choose a property." }
          : {}),
        ...(allocation.allocationType === "property" && !allocation.categoryId
          ? { categoryId: "Choose a category." }
          : {}),
      };
    },
  );
  const propertyAmount = allocationDraft.reduce(
    (total, allocation) =>
      total +
      (allocation.allocationType === "property"
        ? (toPennies(allocation.amount) ?? BigInt(0))
        : BigInt(0)),
    BigInt(0),
  );
  const personalAmount = allocationDraft.reduce(
    (total, allocation) =>
      total +
      (allocation.allocationType === "personal"
        ? (toPennies(allocation.amount) ?? BigInt(0))
        : BigInt(0)),
    BigInt(0),
  );
  const remaining =
    amount === null ? null : amount - propertyAmount - personalAmount;
  const totalError =
    remaining !== null && remaining < BigInt(0)
      ? "Allocations cannot exceed the transaction amount."
      : workspace?.role === "restricted_access" &&
          (allocationDraft.length === 0 || remaining !== BigInt(0))
        ? "Allocate the full transaction amount to your assigned properties."
        : undefined;
  const errors: Partial<Record<Field, string>> = {
    ...(!amount || amount <= BigInt(0) || amount > BigInt("999999999999999999")
      ? {
          amount:
            "Enter an amount greater than zero with up to two decimal places.",
        }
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
    ...(!splitMode && !form.propertyId
      ? { propertyId: "Choose a property." }
      : {}),
    ...(!splitMode && !form.categoryId
      ? { categoryId: "Choose a category." }
      : {}),
  };
  const valid =
    Object.keys(errors).length === 0 &&
    (!splitMode ||
      (!totalError &&
        allocationErrors.every((row) => Object.keys(row).length === 0))) &&
    (!id || !!existingRecord);
  const set = (field: Field, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));
  const fieldError = (field: Field) =>
    touched[field] || submitted ? errors[field] : undefined;
  const changeAllocation = (index: number, change: Partial<AllocationDraft>) =>
    setAllocationDraft((current) =>
      current.map((allocation, row) =>
        row === index ? { ...allocation, ...change } : allocation,
      ),
    );
  const startSplitting = () => {
    if (!splitWasUsed) {
      setAllocationDraft([
        {
          key: existingRecord?.allocations[0]?.id ?? "first",
          allocationType: "property",
          propertyId: form.propertyId,
          categoryId: form.categoryId,
          amount: form.amount,
        },
      ]);
      setSplitWasUsed(true);
    }
    setSplitMode(true);
  };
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
        allocations: splitMode
          ? allocationDraft.map((allocation) => ({
              allocationType: allocation.allocationType,
              propertyId:
                allocation.allocationType === "property"
                  ? allocation.propertyId
                  : null,
              categoryId:
                allocation.allocationType === "property"
                  ? allocation.categoryId
                  : null,
              amount: allocation.amount.trim(),
            }))
          : [
              {
                allocationType: "property",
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
                  onChange={() => {
                    set("transactionType", type);
                    set("categoryId", "");
                    setAllocationDraft((current) =>
                      current.map((allocation) => ({
                        ...allocation,
                        allocationType:
                          type === "income"
                            ? "property"
                            : allocation.allocationType,
                        propertyId:
                          type === "income" &&
                          allocation.allocationType === "personal"
                            ? ""
                            : allocation.propertyId,
                        categoryId: "",
                      })),
                    );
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Allocation</h2>
          {splitMode ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setSplitMode(false)}
            >
              Use standard entry
            </Button>
          ) : (
            <Button type="button" variant="ghost" onClick={startSplitting}>
              Split transaction
            </Button>
          )}
        </div>
        {splitMode ? (
          <AllocationEditor
            rows={allocationDraft}
            rowErrors={allocationErrors}
            showErrors={(key, field) =>
              !!(allocationTouched[key]?.[field] || submitted)
            }
            onTouched={(key, field) =>
              setAllocationTouched((current) => ({
                ...current,
                [key]: { ...current[key], [field]: true },
              }))
            }
            onChange={changeAllocation}
            onAdd={() =>
              setAllocationDraft((current) => [
                ...current,
                {
                  key: crypto.randomUUID(),
                  allocationType: "property",
                  propertyId: "",
                  categoryId: "",
                  amount:
                    remaining !== null && remaining > BigInt(0)
                      ? penniesToDecimal(remaining)
                      : "",
                },
              ])
            }
            onRemove={(index) =>
              setAllocationDraft((current) =>
                current.filter((_, row) => row !== index),
              )
            }
            transactionType={form.transactionType}
            categories={categories.data ?? []}
            properties={properties.data?.properties ?? []}
            transactionAmount={amount}
            propertyAmount={propertyAmount}
            personalAmount={personalAmount}
            remaining={remaining}
            totalError={totalError}
          />
        ) : (
          <>
            {splitWasUsed && (
              <p className="text-app-secondary text-xs">
                Your split draft is kept until you save. Saving a standard entry
                replaces its allocations.
              </p>
            )}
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
