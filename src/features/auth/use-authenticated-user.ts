"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { getCurrentUser } from "./api";

export const authenticatedUserQueryKey = ["auth", "me"] as const;

export function useAuthenticatedUser(enabled = true) {
  const queryClient = useQueryClient();
  const previousUserId = useRef<string | null>(null);
  const query = useQuery({
    queryKey: authenticatedUserQueryKey,
    queryFn: getCurrentUser,
    enabled,
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    const userId = query.data?.id;
    if (!userId) return;
    if (previousUserId.current && previousUserId.current !== userId) {
      queryClient.removeQueries({
        predicate: ({ queryKey }) => queryKey[0] !== "auth",
      });
    }
    previousUserId.current = userId;
  }, [query.data?.id, queryClient]);

  return query;
}
