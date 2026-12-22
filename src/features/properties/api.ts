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
  isPersonalIdentity: boolean;
};
export type ManagedOwnerInput = {
  ownerType: "individual" | "company";
  firstName: string | null;
  middleNames: string | null;
  lastName: string | null;
  companyName: string | null;
  associateWithUser?: boolean;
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
export type AddressSuggestion = {
  id: string;
  label: string;
  addressLine1: string;
  addressLine2: string | null;
  townCity: string | null;
  countyRegion: string | null;
  postcode: string;
};

export async function listProperties(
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
  return apiRequest<PropertyPage>(`properties?${params}`);
}
export const getProperty = (id: string) =>
  apiRequest<PropertyRecord>(`properties/${id}`);
export const listOwners = () => apiRequest<ManagedOwner[]>("properties/owners");
export const getOwner = (id: string) =>
  apiRequest<{ owner: ManagedOwner; properties: PropertySummary[] }>(
    `properties/owners/${id}`,
  );
export const getPersonalOwner = () =>
  apiRequest<ManagedOwner | null>("properties/owners/personal");
export const createOwner = (body: ManagedOwnerInput) =>
  apiRequest<ManagedOwner>("properties/owners", {
    method: "POST",
    body: JSON.stringify(body),
  });
export const updateOwner = (id: string, body: ManagedOwnerInput) =>
  apiRequest<ManagedOwner>(`properties/owners/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
export const registerProperty = (
  body: Omit<RegisterPropertyInput, "allocation"> & {
    allocation: RegistrationAllocationInput | null;
  },
) =>
  apiRequest<{ id: string }>("properties", {
    method: "POST",
    body: JSON.stringify(body),
  });
export const updatePropertyDetails = (id: string, body: PropertyDetails) =>
  apiRequest<void>(`properties/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
export const updateMortgage = (id: string, body: MortgageInput) =>
  apiRequest<void>(`properties/${id}/mortgage`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
export const searchAddresses = (query: string) =>
  apiRequest<{ addresses: AddressSuggestion[] }>(
    `properties/address-search?q=${encodeURIComponent(query)}`,
  );
