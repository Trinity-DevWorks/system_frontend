"use client";

import { getLocaleFromPathname, withLocalePrefix } from "@/lib/locale-path";
import { useFallbackPollInterval } from "@/lib/realtime-connection";
import { formatTenantDateTime } from "@/lib/tenant-format";
import { useQuery } from "@tanstack/react-query";
import { Alert } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";
import {
  TENANT_MAINTENANCE_STATUS_QUERY_KEY,
  fetchTenantMaintenanceStatus,
  maintenanceMessage,
} from "../api/maintenanceStatus.api";

/** Polled only while the realtime socket is down (otherwise central pushes changes). */
const FALLBACK_POLL_MS = 120_000;

/**
 * Tenant shell banner: "Maintenance starts at … — save your work" while a window is scheduled.
 * When it starts, the next API call (or this poll) moves the user to the maintenance page.
 */
export default function MaintenanceBanner() {
  const t = useTranslations("Maintenance");
  const locale = useLocale();

  const pollInterval = useFallbackPollInterval(FALLBACK_POLL_MS);
  const { data } = useQuery({
    queryKey: TENANT_MAINTENANCE_STATUS_QUERY_KEY,
    queryFn: fetchTenantMaintenanceStatus,
    refetchInterval: pollInterval,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (data?.state === "active" && typeof window !== "undefined" && !window.location.pathname.includes("/maintenance")) {
      // Same page the API redirect uses (lib/axios.js), reached even if the user is idle.
      window.location.href = withLocalePrefix(getLocaleFromPathname(window.location.pathname), "/maintenance");
    }
  }, [data?.state]);

  if (data?.state !== "scheduled") return null;

  const text = maintenanceMessage(data, locale);
  const title = data.starts_at
    ? t("bannerTitle", { time: formatTenantDateTime(data.starts_at) })
    : t("bannerTitleSoon");

  return (
    <Alert
      type="warning"
      showIcon
      banner
      className="!mb-2 rounded-md"
      title={title}
      description={[text, data.ends_at ? t("bannerUntil", { time: formatTenantDateTime(data.ends_at) }) : null]
        .filter(Boolean)
        .join(" · ") || undefined}
    />
  );
}
