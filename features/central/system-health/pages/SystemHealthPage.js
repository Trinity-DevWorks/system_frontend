"use client";

import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { useCentralResourceAccess } from "@/lib/central-permissions";
import dayjs from "@/lib/dayjs";
import { ReloadOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Spin, Typography } from "antd";
import { useTranslations } from "next-intl";
import { fetchSystemHealth } from "../api/systemHealth.api";
import FailedJobsCard from "../components/FailedJobsCard";
import HealthAlertsCard from "../components/HealthAlertsCard";
import HealthCheckCard from "../components/HealthCheckCard";
import { CENTRAL_SYSTEM_HEALTH_QUERY_KEY } from "../queries/systemHealthQueryKeys";

/** Re-check every minute while the page is open. */
const REFRESH_MS = 60_000;

/**
 * Central System health: is each service the ERP depends on working, plus failed background jobs.
 */
export default function SystemHealthPage() {
  const t = useTranslations("CentralSystemHealth");
  const tApiErrors = useTranslations("ApiErrors");
  const access = useCentralResourceAccess("system_health");

  const query = useQuery({
    queryKey: CENTRAL_SYSTEM_HEALTH_QUERY_KEY,
    queryFn: fetchSystemHealth,
    refetchInterval: REFRESH_MS,
  });
  const report = query.data;
  const checks = Array.isArray(report?.checks) ? report.checks : [];

  const overallType = report?.status === "error" ? "error" : report?.status === "warning" ? "warning" : "success";

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-auto p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Typography.Text type="secondary" className="text-xs">
          {report?.checked_at ? t("checkedAt", { time: dayjs(report.checked_at).fromNow() }) : null}
        </Typography.Text>
        <Button
          className="ms-auto"
          icon={<ReloadOutlined />}
          loading={query.isFetching}
          onClick={() => query.refetch()}
        >
          {t("refresh")}
        </Button>
      </div>

      {query.isPending ? (
        <div className="flex min-h-40 items-center justify-center">
          <Spin />
        </div>
      ) : query.isError ? (
        <Alert type="error" showIcon title={t("loadError")} description={getLocalizedApiErrorMessage(tApiErrors, query.error)} />
      ) : (
        <>
          <Alert type={overallType} showIcon title={t(`overall_${report?.status ?? "ok"}`)} />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {checks.map((check) => (
              <HealthCheckCard key={check.key} check={check} t={t} />
            ))}
          </div>
        </>
      )}

      <FailedJobsCard canEdit={access.canEdit} t={t} tApiErrors={tApiErrors} />
      <HealthAlertsCard canEdit={access.canEdit} t={t} tApiErrors={tApiErrors} />
    </div>
  );
}
