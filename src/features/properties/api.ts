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
  existingMortgageId: string | null;
  lender: string | null;
  repaymentType: RepaymentType | null;
  dealEndMonth: number | null;
  dealEndYear: number | null;
};
export type RegisterPropertyInput = {
  registrationKey: string;
  details: PropertyDetails;
  assignment: { versionId: string; effectiveFrom: string };
  mortgage: MortgageInput;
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
export type OwnershipStructureDetails = OwnershipStructure & {
  associatedProperties: {
    propertyId: string;
    addressLine1: string;
    addressLine2: string | null;
    townCity: string | null;
    countyRegion: string | null;
    postcode: string | null;
    country: string | null;
    effectiveFrom: string;
    versionId: string;
    shares: OwnershipStructureShare[];
  }[];
};
export type OwnershipAssignment = {
  id: string;
  propertyId: string;
  structureId: string;
  structureName: string;
  versionId: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  shares: OwnershipStructureShare[];
};
export type OwnershipCorrection = {
  id: string;
  assignmentId: string;
  previousVersionId: string;
  correctedVersionId: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  correctedByUserId: string;
  correctedAt: string;
  previousStructureName: string;
  correctedStructureName: string;
  correctedByName: string;
  previousShares: OwnershipStructureShare[];
  correctedShares: OwnershipStructureShare[];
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
  currentOwnershipStructure?: { id: string; name: string };
};
export type PropertyPage = { properties: PropertySummary[]; total: number };
export type PropertyRecord = {
  property: PropertySummary;
  currentOwnership: OwnershipAssignment | null;
  mortgages: MortgageRecord[];
};
export type MortgageRecord = Omit<
  MortgageInput,
  "hasMortgage" | "existingMortgageId"
> & {
  id: string;
  repaymentType: RepaymentType;
  properties: { id: string; addressLine1: string; postcode: string | null }[];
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
  workspaceRequest<OwnershipStructureDetails>(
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
export const listOwnershipHistory = (workspaceId: string, propertyId: string) =>
  workspaceRequest<OwnershipAssignment[]>(
    workspaceId,
    `properties/${propertyId}/ownership-assignments`,
  );
export const listOwnershipCorrections = (
  workspaceId: string,
  propertyId: string,
) =>
  workspaceRequest<OwnershipCorrection[]>(
    workspaceId,
    `properties/${propertyId}/ownership-corrections`,
  );
export const assignOwnership = (
  workspaceId: string,
  body: { propertyIds: string[]; versionId: string; effectiveFrom: string },
) =>
  workspaceRequest<void>(workspaceId, "properties/ownership-assignments", {
    method: "POST",
    body: JSON.stringify(body),
  });
export const correctOwnership = (
  workspaceId: string,
  propertyId: string,
  assignmentId: string,
  versionId: string,
) =>
  workspaceRequest<void>(
    workspaceId,
    `properties/${propertyId}/ownership-assignments/${assignmentId}`,
    { method: "PUT", body: JSON.stringify({ versionId }) },
  );
export const createOwnershipVersion = (
  workspaceId: string,
  structureId: string,
  body: {
    name?: string;
    shares: CreateOwnershipStructureInput["shares"];
    apply?: { propertyIds: string[]; effectiveFrom: string };
  },
) =>
  workspaceRequest<{ id: string }>(
    workspaceId,
    `properties/ownership-structures/${structureId}/versions`,
    { method: "POST", body: JSON.stringify(body) },
  );
export const renameOwnershipStructure = (
  workspaceId: string,
  structureId: string,
  name: string,
) =>
  workspaceRequest<OwnershipStructure>(
    workspaceId,
    `properties/ownership-structures/${structureId}`,
    { method: "PATCH", body: JSON.stringify({ name }) },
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
  body: RegisterPropertyInput,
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
export const listMortgages = (workspaceId: string) =>
  workspaceRequest<MortgageRecord[]>(workspaceId, "mortgages");
export const getMortgage = (workspaceId: string, id: string) =>
  workspaceRequest<MortgageRecord>(workspaceId, `mortgages/${id}`);
export const createMortgage = (workspaceId: string, body: MortgageInput) =>
  workspaceRequest<MortgageRecord>(workspaceId, "mortgages", {
    method: "POST",
    body: JSON.stringify(body),
  });
export const updateMortgage = (
  workspaceId: string,
  id: string,
  body: MortgageInput,
) =>
  workspaceRequest<void>(workspaceId, `mortgages/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
export const linkMortgageProperty = (
  workspaceId: string,
  id: string,
  propertyId: string,
) =>
  workspaceRequest<void>(
    workspaceId,
    `mortgages/${id}/properties/${propertyId}`,
    { method: "PUT" },
  );
export const unlinkMortgageProperty = (
  workspaceId: string,
  id: string,
  propertyId: string,
) =>
  workspaceRequest<void>(
    workspaceId,
    `mortgages/${id}/properties/${propertyId}`,
    { method: "DELETE" },
  );
export const searchAddresses = (query: string) =>
  apiRequest<{ addresses: AddressSuggestion[] }>(
    `properties/address-search?q=${encodeURIComponent(query)}`,
  );
