"use client";

import { useQuery } from "@tanstack/react-query";
import { getHmrcObligations } from "../api";

export function useHmrcObligations(
  taxYear: string,
  enrolmentId: string,
  typeOfBusiness?: "self-employment" | "uk-property" | "foreign-property",
) {
  return useQuery({
    queryKey: ["hmrc", "obligations", enrolmentId, taxYear, typeOfBusiness],
    queryFn: () => getHmrcObligations(taxYear, enrolmentId, typeOfBusiness),
    retry: false,
    staleTime: 60_000,
    enabled: taxYear.length > 0 && enrolmentId.length > 0,
  });
}
