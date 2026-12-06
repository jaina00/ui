"use client";

import { useQuery } from "@tanstack/react-query";
import { getHmrcObligations } from "../api";

export function useHmrcObligations(taxYear: string, enrolmentId: string) {
  return useQuery({
    queryKey: ["hmrc", "obligations", enrolmentId, taxYear],
    queryFn: () => getHmrcObligations(taxYear, enrolmentId),
    retry: false,
    staleTime: 60_000,
    enabled: taxYear.length > 0 && enrolmentId.length > 0,
  });
}
