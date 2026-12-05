"use client";

import { useQuery } from "@tanstack/react-query";
import { getPropertyObligations } from "../api";

export function usePropertyObligations(taxYear: string, enrolmentId: string) {
  return useQuery({
    queryKey: ["hmrc", "property-obligations", enrolmentId, taxYear],
    queryFn: () => getPropertyObligations(taxYear, enrolmentId),
    retry: false,
    staleTime: 60_000,
    enabled: taxYear.length > 0 && enrolmentId.length > 0,
  });
}
