import { apiRequest } from "@/lib/api/client";
import { getUkTaxYearRange } from "./model";
import type { HmrcEnrolment, PropertyObligation } from "./types";

export function getHmrcEnrolments(): Promise<HmrcEnrolment[]> {
  return apiRequest<HmrcEnrolment[]>("hmrc/enrolments");
}

export function getPropertyObligations(
  taxYear: string,
  enrolmentId: string,
): Promise<PropertyObligation[]> {
  const { fromDate, toDate } = getUkTaxYearRange(taxYear);
  const query = new URLSearchParams({
    enrolmentId,
    fromDate,
    toDate,
  });

  return apiRequest<PropertyObligation[]>(`hmrc/obligations?${query}`);
}
