"use client";

import { useRouter } from "@/i18n/navigation";
import { useFallbackPollInterval } from "@/lib/realtime-connection";
import { formatTenantDateTime } from "@/lib/tenant-format";
import PlatformRealtimeListener from "@/shell/PlatformRealtimeListener";
import { ToolOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Button, Result, Spin, Typography } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";
import {
  TENANT_MAINTENANCE_STATUS_QUERY_KEY,
  fetchTenantMaintenanceStatus,
  maintenanceMessage,
} from "../api/maintenanceStatus.api";

/**
 * While the realtime socket is down, check every 30 seconds; when connected, central pushes the end
 * of maintenance and the page leaves on its own.
 */
const FALLBACK_POLL_MS = 30_000;

/**
 * Shown on a tenant host while central maintenance mode is active (every API call answers
 * TENANT_MAINTENANCE meanwhile). The session is kept, so users continue where they were.
 */
export default function MaintenancePage() {
  const t = useTranslations("Maintenance");
  const locale = useLocale();
  const router = useRouter();

  const pollInterval = useFallbackPollInterval(FALLBACK_POLL_MS);
  const query = useQuery({
    queryKey: TENANT_MAINTENANCE_STATUS_QUERY_KEY,
    queryFn: fetchTenantMaintenanceStatus,
    refetchInterval: pollInterval,
    refetchOnWindowFocus: true,
  });
  const status = query.data;
  const over = Boolean(status) && status.state !== "active";

  useEffect(() => {
    // The proxy sends users without a session to the login page from here.
    if (over) router.replace("/main/overview");
  }, [over, router]);

  if (query.isPending || over) {
    return (
      <div className="flex min-h-full items-center justify-center p-6">
        <Spin size="large" />
      </div>
    );
  }

  const text = maintenanceMessage(status, locale);

  return (
    <div className="flex min-h-full flex-col items-center justify-center p-6">
      <PlatformRealtimeListener withAnnouncements={false} />
      <Result
        icon={<ToolOutlined className="!text-[var(--ant-color-warning)]" />}
        title={t("title")}
        subTitle={
          <div className="mx-auto flex max-w-xl flex-col gap-2">
            <Typography.Text>{text || t("defaultMessage")}</Typography.Text>
            {status?.ends_at ? (
              <Typography.Text type="secondary">{t("backAt", { time: formatTenantDateTime(status.ends_at) })}</Typography.Text>
            ) : null}
            <Typography.Text type="secondary" className="text-xs">
              {t("autoReturn")}
            </Typography.Text>
          </div>
        }
        extra={
          <Button onClick={() => query.refetch()} loading={query.isFetching}>
            {t("checkAgain")}
          </Button>
        }
      />
    </div>
  );
}
