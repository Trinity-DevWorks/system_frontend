"use client";

/**
 * Listens on the public `platform` channel for "maintenance / announcements changed" (sent by
 * central on save, and by the scheduler when a start or end time passes) and re-fetches them.
 *
 * The event carries no content: each app asks for its own status, after a short random delay so
 * thousands of open tabs do not all hit the API in the same second. While the socket is connected
 * those queries do not poll; on reconnect they re-sync once (see lib/realtime-connection.js).
 */

import { TENANT_ANNOUNCEMENTS_QUERY_KEY } from "@/features/announcements/api/announcements.api";
import { TENANT_MAINTENANCE_STATUS_QUERY_KEY } from "@/features/maintenance/api/maintenanceStatus.api";
import { getEcho, isReverbConfigured } from "@/lib/echo";
import { useRealtimeResync } from "@/lib/realtime-connection";
import { resolveHostMode } from "@/lib/runtime-mode";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";

const CHANNEL = "platform";
const EVENT = ".status.changed";
/** Spread the re-fetches over this window. */
const MAX_JITTER_MS = 5_000;

const KEYS = {
  maintenance: TENANT_MAINTENANCE_STATUS_QUERY_KEY,
  announcements: TENANT_ANNOUNCEMENTS_QUERY_KEY,
};

/** @param {{ withAnnouncements?: boolean }} props `false` on pages without a signed-in user */
export default function PlatformRealtimeListener({ withAnnouncements = true }) {
  const queryClient = useQueryClient();

  const refetch = useCallback(
    (/** @type {string[]} */ scopes) => {
      for (const scope of scopes) {
        if (scope === "announcements" && !withAnnouncements) continue;
        const key = KEYS[/** @type {keyof typeof KEYS} */ (scope)];
        if (key) queryClient.invalidateQueries({ queryKey: key });
      }
    },
    [queryClient, withAnnouncements],
  );

  useRealtimeResync(useCallback(() => refetch(Object.keys(KEYS)), [refetch]));

  useEffect(() => {
    if (typeof window === "undefined" || !isReverbConfigured()) return undefined;
    const { isCentral, tenantSlug } = resolveHostMode(window.location.hostname);
    if (isCentral || !tenantSlug) return undefined;

    const echo = getEcho();
    if (!echo) return undefined;

    const timers = new Set();
    echo.channel(CHANNEL).listen(EVENT, (/** @type {{ scopes?: string[] }} */ event) => {
      const scopes = Array.isArray(event?.scopes) ? event.scopes : Object.keys(KEYS);
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        refetch(scopes);
      }, Math.floor(Math.random() * MAX_JITTER_MS));
      timers.add(timer);
    });

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      try {
        echo.channel(CHANNEL).stopListening(EVENT);
      } catch {
        // ignore
      }
    };
  }, [refetch]);

  return null;
}
