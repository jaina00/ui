import { apiRequest } from "@/lib/api/client";

export type PropertyLocation = "uk" | "overseas";
export type PropertyType = "residential" | "commercial" | "mixed_use";
export type RepaymentType =
  "interest_only" | "capital_repayment" | "part_and_part";
export type PropertyDetails = {
  location: PropertyLocation;
  jurisdiction: "england_wales" | "scotland" | "northern_ireland" | null;
  country: string | null;
  name: string | null;
  addressLine1: string;
  addressLine2: string | null;
  townCity: string | null;
  countyRegion: string | null;
  postcode: string | null;
  propertyType: PropertyType;
  tenure: "freehold" | "leasehold" | "other" | null;
};
export type MortgageInput = {
  hasMortgage: boolean;
  lender: string | null;
  repaymentType: RepaymentType | null;
  dealEndMonth: number | null;
  dealEndYear: number | null;
};
export type RegisterPropertyInput = {
  registrationKey: string;
  details: PropertyDetails;
  allocation: RegistrationAllocationInput;
  mortgage: MortgageInput;
};
export type RegistrationAllocationInput = {
  choice: "personal" | "joint" | "company" | null;
  effectiveFrom: string;
  shares: { ownerId: string; percentage: string }[];
};
export type ManagedOwner = {
  id: string;
  ownerType: "individual" | "company";
  firstName: string | null;
  middleNames: string | null;
  lastName: string | null;
  companyName: string | null;
  taxEntityId: string | null;
  propertyCount: number;
  isCurrentUser: boolean;
  mtdReportingEnabled: boolean;
  accountLinked: boolean;
  taxInvitationEmail: string | null;
};
export type ManagedOwnerInput = {
  ownerType: "individual" | "company";
  firstName: string | null;
  middleNames: string | null;
  lastName: string | null;
  companyName: string | null;
  associateWithUser?: boolean;
  mtdReportingEnabled?: boolean;
  taxInvitationEmail?: string | null;
};
export type OwnershipStructureShare = {
  propertyOwnerId: string;
  ownerDisplayName: string;
  ownerType: "individual" | "company";
  ownershipPercentage: string | null;
  incomeExpensePercentage: string;
};
export type OwnershipStructure = {
  id: string;
  name: string;
  versionId: string;
  versionNumber: number;
  assignedPropertyCount: number;
  shares: OwnershipStructureShare[];
};
export type CreateOwnershipStructureInput = {
  name: string;
  shares: {
    ownerId: string;
    ownershipPercentage: string | null;
    incomeExpensePercentage: string;
  }[];
};
export type PropertySummary = PropertyDetails & {
  id: string;
  createdAt: string;
};
export type PropertyPage = { properties: PropertySummary[]; total: number };
export type OwnerRecord = {
  id: string;
  ownerType: "individual" | "company";
  firstName: string | null;
  middleNames: string | null;
  lastName: string | null;
  taxEntityId: string | null;
  companyName: string | null;
};
export type PropertyRecord = {
  property: PropertySummary;
  owners: OwnerRecord[];
  taxAllocations: {
    id: string;
    propertyOwnerId: string;
    allocationPercentage: string;
    effectiveFrom: string;
    effectiveTo: string | null;
  }[];
  mortgage: MortgageInput;
};
export type RestrictedPropertyRecord = { property: PropertySummary };
export type AddressSuggestion = {
  id: string;
  label: string;
  addressLine1: string;
  addressLine2: string | null;
  townCity: string | null;
  countyRegion: string | null;
  postcode: string;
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

export async function listProperties(
  workspaceId: string,
  filters: {
    search?: string;
    propertyType?: string;
    descending?: boolean;
    page?: number;
    pageSize?: number;
  } = {},
) {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.propertyType) params.set("propertyType", filters.propertyType);
  if (filters.descending) params.set("descending", "true");
  if (filters.page) params.set("page", String(filters.page));
  if (filters.pageSize) params.set("pageSize", String(filters.pageSize));
  return workspaceRequest<PropertyPage>(workspaceId, `properties?${params}`);
}
export async function listAllProperties(
  workspaceId: string,
): Promise<PropertyPage> {
  const properties: PropertySummary[] = [];
  let page = 1;
  let total = 0;
  do {
    const result = await listProperties(workspaceId, { page, pageSize: 100 });
    properties.push(...result.properties);
    total = result.total;
    page += 1;
    if (result.properties.length === 0) break;
  } while (properties.length < total);
  return { properties, total };
}
export const getProperty = (workspaceId: string, id: string) =>
  workspaceRequest<PropertyRecord | RestrictedPropertyRecord>(
    workspaceId,
    `properties/${id}`,
  );
export const listOwners = (workspaceId: string) =>
  workspaceRequest<ManagedOwner[]>(workspaceId, "properties/owners");
export const listOwnershipStructures = (workspaceId: string) =>
  workspaceRequest<OwnershipStructure[]>(
    workspaceId,
    "properties/ownership-structures",
  );
export const getOwnershipStructure = (workspaceId: string, id: string) =>
  workspaceRequest<OwnershipStructure>(
    workspaceId,
    `properties/ownership-structures/${id}`,
  );
export const createOwnershipStructure = (
  workspaceId: string,
  body: CreateOwnershipStructureInput,
) =>
  workspaceRequest<OwnershipStructure>(
    workspaceId,
    "properties/ownership-structures",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
export const getOwner = (workspaceId: string, id: string) =>
  workspaceRequest<{ owner: ManagedOwner; properties: PropertySummary[] }>(
    workspaceId,
    `properties/owners/${id}`,
  );
export const createOwner = (workspaceId: string, body: ManagedOwnerInput) =>
  workspaceRequest<ManagedOwner>(workspaceId, "properties/owners", {
    method: "POST",
    body: JSON.stringify(body),
  });
export const updateOwner = (
  workspaceId: string,
  id: string,
  body: ManagedOwnerInput,
) =>
  workspaceRequest<ManagedOwner>(workspaceId, `properties/owners/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
export const registerProperty = (
  workspaceId: string,
  body: Omit<RegisterPropertyInput, "allocation"> & {
    allocation: RegistrationAllocationInput | null;
  },
) =>
  workspaceRequest<{ id: string }>(workspaceId, "properties", {
    method: "POST",
    body: JSON.stringify(body),
  });
export const updatePropertyDetails = (
  workspaceId: string,
  id: string,
  body: PropertyDetails,
) =>
  workspaceRequest<void>(workspaceId, `properties/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
export const updateMortgage = (
  workspaceId: string,
  id: string,
  body: MortgageInput,
) =>
  workspaceRequest<void>(workspaceId, `properties/${id}/mortgage`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
export const searchAddresses = (query: string) =>
  apiRequest<{ addresses: AddressSuggestion[] }>(
    `properties/address-search?q=${encodeURIComponent(query)}`,
  );
