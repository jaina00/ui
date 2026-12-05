"use client";

import { useQuery } from "@tanstack/react-query";
import { getHmrcEnrolments } from "../api";

export function useHmrcEnrolments() {
  return useQuery({
    queryKey: ["hmrc", "enrolments"],
    queryFn: getHmrcEnrolments,
    retry: false,
    staleTime: 60_000,
  });
}
