"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Popover } from "@base-ui/react/popover";
import { Dialog } from "@base-ui/react/dialog";
import { MoreHorizontal, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { FormFieldLabel } from "@/components/ui/form-field";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import { listAllProperties } from "@/features/properties/api";
import { categoryColour } from "./category-colours";
import {
  deleteTransaction,
  listCategories,
  listTransactions,
  type TransactionFilters,
  type TransactionRecord,
} from "./api";
import { formatMoney, penniesToDecimal, toPennies } from "./money";

type Tab = "all" | "income" | "expense" | "review";
const tabs: { id: Tab; label: string }[] = [
  { id: "all", label: "All transactions" },
  { id: "income", label: "Income" },
  { id: "expense", label: "Expenses" },
  { id: "review", label: "Needs review" },
];

export function TransactionsPage() {
  const workspace = useWorkspaceSelection();
  const workspaceId = workspace?.id;
  const restricted = workspace?.role === "restricted_access";
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const filters: TransactionFilters = {
    transactionType: tab === "income" || tab === "expense" ? tab : undefined,
    needsReview: tab === "review",
    search,
    dateFrom,
    dateTo,
    propertyId,
    categoryId,
    page,
    pageSize: 20,
  };
  const data = useQuery({
    queryKey: ["transactions", workspaceId, filters],
    queryFn: () => listTransactions(workspaceId!, filters),
    enabled: !!workspaceId,
  });
  const properties = useQuery({
    queryKey: ["properties", workspaceId],
    queryFn: () => listAllProperties(workspaceId!),
    enabled: !!workspaceId,
  });
  const categories = useQuery({
    queryKey: ["transaction-categories"],
    queryFn: listCategories,
  });
  const remove = useMutation({
    mutationKey: ["workspace-write", workspaceId],
    mutationFn: () => deleteTransaction(workspaceId!, deleteId!),
    onSuccess: () => {
      setDeleteId(null);
      void queryClient.invalidateQueries({
        queryKey: ["transactions", workspaceId],
      });
    },
  });
  const changeFilter = (set: (value: string) => void, value: string) => {
    set(value);
    setPage(1);
  };
  const pageCount = Math.max(1, Math.ceil((data.data?.total ?? 0) / 20));
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-9 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-app-foreground text-[29px] font-medium">
            Transactions
          </h1>
          <p className="text-app-secondary mt-1 text-sm">
            Manage your property income and expenses.
          </p>
        </div>
        <Link className={buttonVariants()} href="/transactions/new">
          <Plus className="size-4" />
          Add transaction
        </Link>
      </div>
      <section
        aria-label="Transaction summary"
        className="mt-7 grid gap-3 sm:grid-cols-3"
      >
        {[
          ["Total income", data.data?.summary.totalIncome, "text-green-700"],
          ["Total expenses", data.data?.summary.totalExpenses, ""],
          ["Net cash flow", data.data?.summary.netCashFlow, ""],
        ].map(([label, value, colour]) => (
          <div key={label} className="border-app-border rounded-xl border p-4">
            <p className="text-app-secondary text-xs">{label}</p>
            <p className={`mt-2 text-2xl font-medium tabular-nums ${colour}`}>
              {value === undefined ? "—" : formatMoney(value)}
            </p>
          </div>
        ))}
      </section>
      {!restricted && (data.data?.summary.needsReviewCount ?? 0) > 0 && (
        <div className="bg-app-subtle mt-5 flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-3 text-sm">
          <span>
            {data.data!.summary.needsReviewCount} transaction
            {data.data!.summary.needsReviewCount === 1 ? "" : "s"} need
            allocation review.
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setTab("review");
              setPage(1);
            }}
          >
            Review transactions
          </Button>
        </div>
      )}
      <nav
        aria-label="Transaction filters"
        className="border-app-border mt-7 flex flex-wrap gap-5 border-b"
      >
        {tabs
          .filter((item) => !restricted || item.id !== "review")
          .map((item) => (
            <button
              type="button"
              key={item.id}
              aria-current={tab === item.id ? "page" : undefined}
              className={`pb-3 text-sm ${tab === item.id ? "border-app-accent text-app-accent border-b-2 font-medium" : "text-app-secondary"}`}
              onClick={() => {
                setTab(item.id);
                setPage(1);
              }}
            >
              {item.label}
            </button>
          ))}
      </nav>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="space-y-1">
          <FormFieldLabel>Search</FormFieldLabel>
          <Input
            aria-label="Search transactions"
            placeholder="Supplier or description"
            value={search}
            onChange={(event) => changeFilter(setSearch, event.target.value)}
          />
        </label>
        <label className="space-y-1">
          <FormFieldLabel>Date from</FormFieldLabel>
          <Input
            type="date"
            value={dateFrom}
            onChange={(event) => changeFilter(setDateFrom, event.target.value)}
          />
        </label>
        <label className="space-y-1">
          <FormFieldLabel>Date to</FormFieldLabel>
          <Input
            type="date"
            value={dateTo}
            onChange={(event) => changeFilter(setDateTo, event.target.value)}
          />
        </label>
        <label className="space-y-1">
          <FormFieldLabel>Property</FormFieldLabel>
          <NativeSelect
            aria-label="Filter by property"
            value={propertyId}
            onChange={(event) =>
              changeFilter(setPropertyId, event.target.value)
            }
          >
            <option value="">All properties</option>
            {properties.data?.properties.map((property) => (
              <option key={property.id} value={property.id}>
                {property.addressLine1}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="space-y-1">
          <FormFieldLabel>Category</FormFieldLabel>
          <NativeSelect
            aria-label="Filter by category"
            value={categoryId}
            onChange={(event) =>
              changeFilter(setCategoryId, event.target.value)
            }
          >
            <option value="">All categories</option>
            {categories.data
              ?.filter((category) => category.parentId)
              .map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
          </NativeSelect>
        </label>
      </div>
      {data.error && (
        <p role="alert" className="text-destructive mt-5 text-sm">
          Unable to load transactions. Please try again.
        </p>
      )}
      {data.isPending && (
        <p role="status" className="mt-6 text-sm">
          Loading transactions…
        </p>
      )}
      {data.data && (
        <div className="border-app-border mt-5 overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="bg-app-subtle text-app-secondary">
              <tr>
                {[
                  "Date",
                  "Transaction",
                  "Category",
                  "Property",
                  "Amount",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="px-4 py-3 font-semibold"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.data.transactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="text-app-secondary px-4 py-12 text-center"
                  >
                    No transactions found.
                  </td>
                </tr>
              ) : (
                data.data.transactions.map((record) => (
                  <TransactionRow
                    key={record.id}
                    record={record}
                    onDelete={() => setDeleteId(record.id)}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
      {data.data && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-app-secondary">
            {data.data.total} transaction{data.data.total === 1 ? "" : "s"}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span>
              Page {page} of {pageCount}
            </span>
            <Button
              variant="outline"
              disabled={page >= pageCount}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
      {deleteId && (
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open && !remove.isPending) setDeleteId(null);
          }}
        >
          <Dialog.Portal className="authenticated-app">
            <Dialog.Backdrop className="bg-app-foreground/35 fixed inset-0 z-50" />
            <Dialog.Popup className="border-app-border bg-card fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border p-6 shadow-sm">
              <Dialog.Title className="text-lg font-medium">
                Delete transaction?
              </Dialog.Title>
              <Dialog.Description className="text-app-secondary mt-2 text-sm">
                This action cannot be undone.
              </Dialog.Description>
              {remove.error && (
                <p role="alert" className="text-destructive mt-3 text-sm">
                  Unable to delete the transaction.
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <Button
                  variant="outline"
                  disabled={remove.isPending}
                  onClick={() => setDeleteId(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate()}
                >
                  {remove.isPending ? "Deleting…" : "Delete"}
                </Button>
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </main>
  );
}

function TransactionRow({
  record,
  onDelete,
}: {
  record: TransactionRecord;
  onDelete: () => void;
}) {
  const first = record.allocations[0];
  const personal = record.allocations.some(
    (item) => item.allocationType === "personal",
  );
  const propertyAllocations = record.allocations.filter(
    (item) => item.allocationType === "property",
  );
  const propertyAddresses = [
    ...new Set(
      propertyAllocations.map((item) => item.propertyAddress).filter(Boolean),
    ),
  ];
  const propertyAmount = propertyAllocations.reduce(
    (sum, item) => sum + (toPennies(item.amount) ?? BigInt(0)),
    BigInt(0),
  );
  const category =
    record.allocations.length === 0
      ? "Unallocated"
      : record.allocations.length > 1
        ? "Split transaction"
        : first.allocationType === "personal"
          ? "Personal expense"
          : first.categoryParentName;
  const subcategory =
    record.allocations.length === 1 && first.allocationType === "property"
      ? first.categoryName
      : record.allocationStatus === "partially_allocated"
        ? "Partially allocated"
        : "";
  const property =
    record.allocations.length === 0
      ? "Not assigned"
      : propertyAddresses.length > 1
        ? "Multiple properties"
        : (propertyAddresses[0] ?? "Personal");
  const date = new Date(
    `${record.transactionDate}T12:00:00Z`,
  ).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <tr className="border-app-border border-t">
      <td className="px-4 py-3 whitespace-nowrap">{date}</td>
      <td className="px-4 py-3">
        <Link
          href={`/transactions/${record.id}`}
          className="text-app-accent font-medium hover:underline"
        >
          {record.supplierOrPayer || record.description || "Transaction"}
        </Link>
        {record.supplierOrPayer && record.description && (
          <p className="text-app-secondary max-w-44 truncate text-xs">
            {record.description}
          </p>
        )}
        {record.allocations.length > 1 && (
          <p className="text-app-secondary mt-1 text-xs">
            Split · {record.allocations.length} allocations
          </p>
        )}
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-block rounded-md border px-2 py-0.5 text-xs ${first?.allocationType === "personal" ? "text-app-secondary" : ""}`}
          style={categoryColour(first?.categoryParentCode ?? "")}
        >
          {category}
        </span>
        {subcategory && (
          <p className="text-app-secondary mt-1 text-xs">{subcategory}</p>
        )}
      </td>
      <td className="max-w-48 px-4 py-3" title={property}>
        <span
          className={`block truncate ${personal && propertyAllocations.length === 0 ? "text-app-secondary" : ""}`}
        >
          {property}
        </span>
        {personal && propertyAllocations.length > 0 && (
          <span className="text-app-secondary text-xs">Personal portion</span>
        )}
      </td>
      <td
        className={`px-4 py-3 text-right font-medium tabular-nums ${record.transactionType === "income" ? "text-green-700" : ""}`}
      >
        {record.transactionType === "income" ? "" : "−"}
        {formatMoney(record.amount)}
        {personal && record.transactionType === "expense" && (
          <p className="text-app-secondary mt-1 text-xs font-normal">
            Property expenses {formatMoney(penniesToDecimal(propertyAmount))}
          </p>
        )}
      </td>
      <td className="px-4 py-3 text-right">
        <Popover.Root>
          <Popover.Trigger
            aria-label="Transaction actions"
            className="hover:bg-app-subtle inline-flex size-8 items-center justify-center rounded-lg focus-visible:ring-2"
          >
            <MoreHorizontal aria-hidden="true" className="size-4" />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              side="bottom"
              align="end"
              sideOffset={4}
              className="z-50"
            >
              <Popover.Popup
                aria-label="Transaction actions"
                className="border-app-border w-32 rounded-lg border bg-white p-1 text-left shadow-md outline-none"
              >
                <Link
                  href={`/transactions/${record.id}`}
                  className="block rounded-md px-3 py-2 hover:bg-gray-50"
                >
                  View
                </Link>
                <Link
                  href={`/transactions/${record.id}?edit=1`}
                  className="block rounded-md px-3 py-2 hover:bg-gray-50"
                >
                  Edit
                </Link>
                <Popover.Close
                  type="button"
                  className="text-destructive w-full rounded-md px-3 py-2 text-left hover:bg-gray-50"
                  onClick={onDelete}
                >
                  Delete
                </Popover.Close>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </td>
    </tr>
  );
}
