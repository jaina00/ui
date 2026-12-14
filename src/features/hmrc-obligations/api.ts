import { apiRequest } from "@/lib/api/client";
import { getUkTaxYearRange } from "./model";
import type { BusinessObligations, HmrcBusiness, HmrcEnrolment } from "./types";

export function getHmrcEnrolments(): Promise<HmrcEnrolment[]> {
  return apiRequest<HmrcEnrolment[]>("hmrc/enrolments");
}

export type ConnectMtdResponse =
  | { id: string; status: "authorization_required"; authorizationUrl: string }
  | { id: string; status: "connected" }
  | { id: string; status: "sync_failed"; error: string };

export function connectMtdLandlords(nino: string): Promise<ConnectMtdResponse> {
  return apiRequest<ConnectMtdResponse>("enrolments/mtd-landlords/connect", {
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

export function getHmrcObligations(
  taxYear: string,
  enrolmentId: string,
  typeOfBusiness?: "self-employment" | "uk-property" | "foreign-property",
): Promise<BusinessObligations[]> {
  const { fromDate, toDate } = getUkTaxYearRange(taxYear);
  const query = new URLSearchParams({
    fromDate,
    toDate,
    ...(typeOfBusiness ? { typeOfBusiness } : {}),
  });

  return apiRequest<BusinessObligations[]>(
    `hmrc/enrolments/${enrolmentId}/obligations?${query}`,
  );
}

export function refreshHmrcEnrolment(enrolmentId: string): Promise<void> {
  return apiRequest<void>(`hmrc/enrolments/${enrolmentId}/refresh`, {
    method: "POST",
  });
}
