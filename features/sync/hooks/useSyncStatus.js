"use client";

import { useQuery } from "@tanstack/react-query";
import { SYNC_STATUS_QUERY_KEY, fetchSyncStatus } from "../api/sync.api";

/** This server's sync state, read again every minute (shared by the header chip and the menu). */
export function useSyncStatus() {
  return useQuery({
    queryKey: SYNC_STATUS_QUERY_KEY,
    queryFn: fetchSyncStatus,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
}
