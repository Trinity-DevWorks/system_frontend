"use client";

import { useFallbackPollInterval } from "@/lib/realtime-connection";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import {
  TENANT_ANNOUNCEMENTS_QUERY_KEY,
  fetchTenantAnnouncements,
  markTenantAnnouncements,
} from "../api/announcements.api";
import AnnouncementAlert from "./AnnouncementAlert";

/** Polled only while the realtime socket is down (otherwise central pushes changes). */
const FALLBACK_POLL_MS = 5 * 60_000;

/** At most this many banners at once (newest first); the rest stay in "What's new". */
const MAX_BANNERS = 3;

/**
 * Tenant shell: live central announcements the user has not closed, above the page.
 * Showing one counts as "seen"; × closes it for this user on every device.
 */
export default function AnnouncementBanners() {
  const queryClient = useQueryClient();
  const reported = useRef(new Set());

  const pollInterval = useFallbackPollInterval(FALLBACK_POLL_MS);
  const { data } = useQuery({
    queryKey: TENANT_ANNOUNCEMENTS_QUERY_KEY,
    queryFn: fetchTenantAnnouncements,
    refetchInterval: pollInterval,
    refetchOnWindowFocus: true,
  });

  const banners = useMemo(
    () => (data?.items ?? []).filter((i) => i.is_live && !i.dismissed).slice(0, MAX_BANNERS),
    [data],
  );

  const mark = useMutation({
    mutationFn: ({ ids, action }) => markTenantAnnouncements(ids, action),
  });

  useEffect(() => {
    const ids = banners.filter((b) => !b.seen && !reported.current.has(b.id)).map((b) => b.id);
    if (!ids.length) return;
    ids.forEach((id) => reported.current.add(id));
    mark.mutate({ ids, action: "seen" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- report each banner once
  }, [banners]);

  const dismiss = (id) => {
    queryClient.setQueryData(TENANT_ANNOUNCEMENTS_QUERY_KEY, (old) =>
      old
        ? { ...old, items: old.items.map((i) => (i.id === id ? { ...i, dismissed: true, seen: true } : i)) }
        : old,
    );
    mark.mutate(
      { ids: [id], action: "dismissed" },
      { onError: () => queryClient.invalidateQueries({ queryKey: TENANT_ANNOUNCEMENTS_QUERY_KEY }) },
    );
  };

  if (!banners.length) return null;

  return (
    <div className="mb-2 flex flex-col gap-2">
      {banners.map((item) => (
        <AnnouncementAlert
          key={item.id}
          item={item}
          onClose={item.is_dismissible ? () => dismiss(item.id) : undefined}
        />
      ))}
    </div>
  );
}
