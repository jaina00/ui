import { apiRequest } from "@/lib/api/client";

export type TransactionType = "income" | "expense";
export type Classification =
  | "income"
  | "revenue_expense"
  | "capital_expenditure"
  | "finance_cost"
  | "loan_principal"
  | "other_non_deductible";

export type TransactionCategory = {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  transactionType: TransactionType;
  classification: Classification | null;
  displayOrder: number;
  isActive: boolean;
};

export type Allocation = {
  id: string;
  allocationType: "property" | "personal";
  propertyId: string | null;
  propertyAddress: string | null;
  categoryId: string | null;
  categoryCode: string | null;
  categoryName: string | null;
  categoryParentCode: string | null;
  categoryParentName: string | null;
  amount: string;
};

export type TransactionRecord = {
  id: string;
  transactionType: TransactionType;
  transactionDate: string;
  amount: string;
  supplierOrPayer: string | null;
  description: string | null;
  vatAmount: string | null;
  allocatedAmount: string;
  allocationStatus: "unallocated" | "partially_allocated" | "fully_allocated";
  allocations: Allocation[];
  createdAt: string;
  updatedAt: string;
};

export type TransactionInput = {
  transactionType: TransactionType;
  transactionDate: string;
  amount: string;
  supplierOrPayer: string | null;
  description: string | null;
  vatAmount: string | null;
  allocations: {
    allocationType: "property" | "personal";
    propertyId: string | null;
    categoryId: string | null;
    amount: string;
  }[];
};

export type TransactionFilters = {
  transactionType?: TransactionType;
  needsReview?: boolean;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  propertyId?: string;
  categoryId?: string;
  page?: number;
  pageSize?: number;
};

export type TransactionPage = {
  transactions: TransactionRecord[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    totalIncome: string;
    totalExpenses: string;
    netCashFlow: string;
    needsReviewCount: number;
  };
};

function workspaceRequest<T>(
  workspaceId: string,
  path: string,
  init: RequestInit = {},
) {
  const headers = new Headers(init.headers);
  headers.set("X-Workspace-Id", workspaceId);
  return apiRequest<T>(path, { ...init, headers });
}

export const listCategories = () =>
  apiRequest<TransactionCategory[]>("transaction-categories");

export function listTransactions(
  workspaceId: string,
  filters: TransactionFilters,
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "" && value !== false)
      query.set(key, String(value));
  }
  return workspaceRequest<TransactionPage>(
    workspaceId,
    `transactions?${query}`,
  );
}

export const getTransaction = (workspaceId: string, id: string) =>
  workspaceRequest<TransactionRecord>(workspaceId, `transactions/${id}`);

export const createTransaction = (
  workspaceId: string,
  input: TransactionInput,
) =>
  workspaceRequest<{ id: string }>(workspaceId, "transactions", {
    method: "POST",
    body: JSON.stringify(input),
  });

export const updateTransaction = (
  workspaceId: string,
  id: string,
  input: TransactionInput,
) =>
  workspaceRequest<void>(workspaceId, `transactions/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });

export const deleteTransaction = (workspaceId: string, id: string) =>
  workspaceRequest<void>(workspaceId, `transactions/${id}`, {
    method: "DELETE",
  });
