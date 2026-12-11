import { apiRequest } from "@/lib/api/client";
import { getUkTaxYearRange } from "./model";
import type { BusinessObligations, HmrcBusiness, HmrcEnrolment } from "./types";

export function getHmrcEnrolments(): Promise<HmrcEnrolment[]> {
  return apiRequest<HmrcEnrolment[]>("hmrc/enrolments");
}

export function createMtdLandlordsService(
  nino: string,
): Promise<{ id: string }> {
  return apiRequest<{ id: string }>("tax-services/mtd-landlords", {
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
  return apiRequest<void>(
    `hmrc/enrolments/${enrolmentId}/refresh`,
    { method: "POST" },
  );
}
