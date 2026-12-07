import { apiRequest } from "@/lib/api/client";
import { getUkTaxYearRange } from "./model";
import type {
  BusinessObligations,
  HmrcBusiness,
  HmrcEnrolment,
  TaxEntity,
} from "./types";

export function getTaxEntities(): Promise<TaxEntity[]> {
  return apiRequest<TaxEntity[]>("tax-entities");
}

export function createTaxEntity(displayName: string): Promise<TaxEntity> {
  return apiRequest<TaxEntity>("tax-entities", {
    method: "POST",
    body: JSON.stringify({ displayName }),
  });
}

export function getHmrcEnrolments(): Promise<HmrcEnrolment[]> {
  return apiRequest<HmrcEnrolment[]>("hmrc/enrolments");
}

export function createMtdIncomeTaxEnrolment(
  taxEntityId: string,
  nino: string,
): Promise<{ id: string }> {
  return apiRequest<{ id: string }>(`tax-entities/${taxEntityId}/enrolments`, {
    method: "POST",
    body: JSON.stringify({ nino }),
  });
}

export function getHmrcBusinesses(
  enrolmentId: string,
): Promise<HmrcBusiness[]> {
  return apiRequest<HmrcBusiness[]>(
    `hmrc/enrolments/${enrolmentId}/businesses`,
  );
}

export function refreshHmrcBusinesses(
  enrolmentId: string,
): Promise<HmrcBusiness[]> {
  return apiRequest<HmrcBusiness[]>(
    `hmrc/enrolments/${enrolmentId}/businesses/refresh`,
    { method: "POST" },
  );
}

export function getHmrcObligations(
  taxYear: string,
  enrolmentId: string,
  typeOfBusiness?: "self-employment" | "uk-property" | "foreign-property",
): Promise<BusinessObligations[]> {
  const { fromDate, toDate } = getUkTaxYearRange(taxYear);
  const query = new URLSearchParams({
    enrolmentId,
    fromDate,
    toDate,
    ...(typeOfBusiness ? { typeOfBusiness } : {}),
  });

  return apiRequest<BusinessObligations[]>(`hmrc/obligations?${query}`);
}
