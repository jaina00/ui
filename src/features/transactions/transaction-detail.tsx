"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useWorkspaceSelection } from "@/features/auth/dashboard-layout";
import { getTransaction } from "./api";
import { formatMoney, penniesToDecimal, toPennies } from "./money";
import { TransactionForm } from "./transaction-form";

export function TransactionDetail({ id }: { id: string }) {
  const params = useSearchParams();
  const workspace = useWorkspaceSelection();
  const transaction = useQuery({
    queryKey: ["transaction", workspace?.id, id],
    queryFn: () => getTransaction(workspace!.id, id),
    enabled: !!workspace,
  });
  if (params.get("edit") === "1") return <TransactionForm id={id} />;
  const record = transaction.data;
  const propertyAmount =
    record?.allocations
      .filter((item) => item.allocationType === "property")
      .reduce(
        (total, item) => total + (toPennies(item.amount) ?? BigInt(0)),
        BigInt(0),
      ) ?? BigInt(0);
  const personalAmount =
    record?.allocations
      .filter((item) => item.allocationType === "personal")
      .reduce(
        (total, item) => total + (toPennies(item.amount) ?? BigInt(0)),
        BigInt(0),
      ) ?? BigInt(0);
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-9 sm:px-8">
      <Link href="/transactions" className="text-app-accent text-sm">
        ← Transactions
      </Link>
      <div className="mt-5 flex items-start justify-between gap-4">
        <h1 className="text-[29px] font-medium">Transaction</h1>
        {record && (
          <Link
            href={`/transactions/${id}?edit=1`}
            className="border-app-border inline-flex h-10 items-center rounded-lg border px-4 text-sm font-medium"
          >
            Edit
          </Link>
        )}
      </div>
      {transaction.isPending && (
        <p role="status" className="mt-5">
          Loading transaction…
        </p>
      )}
      {transaction.error && (
        <p role="alert" className="text-destructive mt-5">
          Unable to load transaction.
        </p>
      )}
      {record && (
        <dl className="border-app-border mt-6 grid grid-cols-2 gap-5 rounded-xl border p-5 text-sm">
          <div>
            <dt className="text-app-secondary">Type</dt>
            <dd className="mt-1 capitalize">{record.transactionType}</dd>
          </div>
          <div>
            <dt className="text-app-secondary">Amount</dt>
            <dd className="mt-1 font-medium">{formatMoney(record.amount)}</dd>
          </div>
          {personalAmount > BigInt(0) && (
            <>
              <div>
                <dt className="text-app-secondary">Property expenses</dt>
                <dd className="mt-1">
                  {formatMoney(penniesToDecimal(propertyAmount))}
                </dd>
              </div>
              <div>
                <dt className="text-app-secondary">Personal expenses</dt>
                <dd className="mt-1">
                  {formatMoney(penniesToDecimal(personalAmount))}
                </dd>
              </div>
            </>
          )}
          <div>
            <dt className="text-app-secondary">Date</dt>
            <dd className="mt-1">
              {new Date(
                `${record.transactionDate}T12:00:00Z`,
              ).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </dd>
          </div>
          <div>
            <dt className="text-app-secondary">Allocation status</dt>
            <dd className="mt-1">
              {record.allocationStatus.replaceAll("_", " ")}
            </dd>
          </div>
          <div>
            <dt className="text-app-secondary">Supplier or payer</dt>
            <dd className="mt-1">{record.supplierOrPayer || "—"}</dd>
          </div>
          <div>
            <dt className="text-app-secondary">VAT amount</dt>
            <dd className="mt-1">
              {record.vatAmount ? formatMoney(record.vatAmount) : "—"}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-app-secondary">Description</dt>
            <dd className="mt-1">{record.description || "—"}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-app-secondary">Allocations</dt>
            <dd className="mt-1">
              {record.allocations.length
                ? record.allocations.map((item) => (
                    <p
                      key={item.id}
                      className="border-app-border flex flex-wrap justify-between gap-2 border-b py-2 last:border-0"
                    >
                      <span
                        className={
                          item.allocationType === "personal"
                            ? "text-app-secondary"
                            : ""
                        }
                      >
                        {item.allocationType === "personal"
                          ? "Personal expense"
                          : `${item.propertyAddress} · ${item.categoryParentName} · ${item.categoryName}`}
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(item.amount)}
                      </span>
                    </p>
                  ))
                : "Not allocated"}
            </dd>
          </div>
        </dl>
      )}
    </main>
  );
}
