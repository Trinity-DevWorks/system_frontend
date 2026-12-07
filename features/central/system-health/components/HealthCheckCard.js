"use client";

import dayjs from "@/lib/dayjs";
import { formatTenantDateTime } from "@/lib/tenant-format";
import {
  CheckCircleFilled,
  CloseCircleFilled,
  ExclamationCircleFilled,
} from "@ant-design/icons";
import { Card, Tooltip, Typography } from "antd";

const STATUS_ICON = {
  ok: <CheckCircleFilled className="text-lg !text-[var(--ant-color-success)]" />,
  warning: <ExclamationCircleFilled className="text-lg !text-[var(--ant-color-warning)]" />,
  error: <CloseCircleFilled className="text-lg !text-[var(--ant-color-error)]" />,
};

/** @param {number | null | undefined} bytes */
export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n < 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = n;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/** @param {string | null | undefined} iso */
function ago(iso) {
  return iso ? dayjs(iso).fromNow() : null;
}

/**
 * One line per check, in the viewer's language.
 *
 * @param {string} key
 * @param {Record<string, any>} d
 * @param {(key: string, values?: Record<string, unknown>) => string} t
 * @returns {string[]}
 */
function describe(key, d, t) {
  if (d.error) return [t("checkFailed", { error: String(d.error) })];
  switch (key) {
    case "database":
      return [
        t("latency", { ms: d.latency_ms }),
        t("tenantCount", { count: d.tenants }),
        ...(d.size_bytes != null ? [t("databaseSize", { size: formatBytes(d.size_bytes) })] : []),
      ];
    case "redis":
      return [t("latency", { ms: d.latency_ms }), ...(d.memory ? [t("redisMemory", { memory: d.memory })] : [])];
    case "queue":
      if (d.sync) return [t("queueSync")];
      return [
        t("queuePending", { count: d.pending ?? 0 }),
        ...(d.oldest_pending_seconds != null
          ? [t("queueOldest", { time: dayjs().subtract(d.oldest_pending_seconds, "second").fromNow() })]
          : []),
        d.last_processed_at ? t("queueLastProcessed", { time: ago(d.last_processed_at) }) : t("queueNeverProcessed"),
      ];
    case "scheduler":
      return d.last_run_at ? [t("schedulerLastRun", { time: ago(d.last_run_at) })] : [t("schedulerNeverRan")];
    case "failed_jobs":
      return [t("failedTotal", { count: d.total ?? 0 }), t("failedLast24h", { count: d.last_24h ?? 0 })];
    case "mail":
      return [d.configured ? t("mailConfigured") : t("mailNotConfigured")];
    case "realtime":
      if (!d.enabled) return [t("realtimeDisabled")];
      return [d.reachable ? t("realtimeReachable", { address: d.address }) : t("realtimeUnreachable", { address: d.address })];
    case "disk":
      if (d.unknown) return [t("diskUnknown")];
      return [t("diskUsed", { percent: d.used_percent }), t("diskFree", { free: formatBytes(d.free_bytes), total: formatBytes(d.total_bytes) })];
    case "app":
      return [
        t("appEnvironment", { env: d.environment }),
        d.debug ? t("appDebugOn") : t("appDebugOff"),
        t("appVersions", { php: d.php, laravel: d.laravel }),
      ];
    default:
      return [];
  }
}

/**
 * @param {{
 *   check: { key: string, status: string, details: Record<string, any> };
 *   t: (key: string, values?: Record<string, unknown>) => string;
 * }} props
 */
export default function HealthCheckCard({ check, t }) {
  const lines = describe(check.key, check.details ?? {}, t);
  const tip = check.key === "scheduler" && check.details?.last_run_at ? formatTenantDateTime(check.details.last_run_at) : undefined;

  return (
    <Card size="small" className="h-full">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">{STATUS_ICON[check.status] ?? STATUS_ICON.warning}</span>
        <div className="min-w-0 flex-1">
          <Typography.Text strong>{t(`check_${check.key}`)}</Typography.Text>
          <Tooltip title={tip}>
            <div>
              {lines.map((line) => (
                <Typography.Text key={line} type="secondary" className="block text-xs">
                  {line}
                </Typography.Text>
              ))}
            </div>
          </Tooltip>
          {check.status !== "ok" ? (
            <Typography.Text type={check.status === "error" ? "danger" : "warning"} className="mt-1 block text-xs">
              {t(`hint_${check.key}`)}
            </Typography.Text>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
