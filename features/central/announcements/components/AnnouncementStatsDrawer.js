"use client";

import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { formatTenantDateTime } from "@/lib/tenant-format";
import { useQuery } from "@tanstack/react-query";
import { Alert, Card, Drawer, Empty, Spin, Statistic, Table, Typography } from "antd";
import { useTranslations } from "next-intl";
import { centralAnnouncementStatsQueryKey, fetchCentralAnnouncementStats } from "../api/announcements.api";

/**
 * Who saw, opened and closed an announcement (total and per tenant), plus the email result.
 *
 * @param {{ record: Record<string, any> | null; onClose: () => void }} props
 */
export default function AnnouncementStatsDrawer({ record, onClose }) {
  const t = useTranslations("CentralAnnouncements");
  const tApiErrors = useTranslations("ApiErrors");
  const open = Boolean(record);

  const query = useQuery({
    queryKey: centralAnnouncementStatsQueryKey(record?.id ?? 0),
    queryFn: () => fetchCentralAnnouncementStats(record.id),
    enabled: open,
    refetchOnMount: "always",
  });
  const stats = query.data;
  const email = stats?.email;

  return (
    <Drawer title={t("statsTitle")} open={open} onClose={onClose} size={640} destroyOnHidden>
      {query.isPending ? (
        <div className="flex min-h-40 items-center justify-center">
          <Spin />
        </div>
      ) : query.isError ? (
        <Alert type="error" showIcon title={getLocalizedApiErrorMessage(tApiErrors, query.error) || t("loadError")} />
      ) : (
        <div className="flex flex-col gap-4">
          <Typography.Text strong>{record?.title_en || record?.title_ar}</Typography.Text>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card size="small">
              <Statistic title={t("statTenants")} value={Number(stats?.target_tenants ?? 0)} />
            </Card>
            <Card size="small">
              <Statistic title={t("statSeen")} value={Number(stats?.seen ?? 0)} />
            </Card>
            <Card size="small">
              <Statistic title={t("statRead")} value={Number(stats?.read ?? 0)} />
            </Card>
            <Card size="small">
              <Statistic title={t("statDismissed")} value={Number(stats?.dismissed ?? 0)} />
            </Card>
          </div>
          <Typography.Text type="secondary" className="text-xs">
            {t("statsHint")}
          </Typography.Text>

          {email?.enabled ? (
            <Alert
              type={email.emailed_at ? (Number(email.failed) > 0 ? "warning" : "success") : "info"}
              showIcon
              title={
                email.emailed_at
                  ? t("emailSentAt", {
                      time: formatTenantDateTime(email.emailed_at),
                      sent: Number(email.sent ?? 0),
                      failed: Number(email.failed ?? 0),
                    })
                  : t("emailPending")
              }
            />
          ) : null}

          <Table
            size="small"
            rowKey="tenant_id"
            pagination={{ pageSize: 10, hideOnSinglePage: true }}
            dataSource={Array.isArray(stats?.tenants) ? stats.tenants : []}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("statsEmpty")} /> }}
            columns={[
              { title: t("colTenant"), dataIndex: "tenant_name", ellipsis: true },
              { title: t("statSeen"), dataIndex: "seen", width: 90, align: "end" },
              { title: t("statRead"), dataIndex: "read", width: 90, align: "end" },
              { title: t("statDismissed"), dataIndex: "dismissed", width: 90, align: "end" },
            ]}
          />
        </div>
      )}
    </Drawer>
  );
}
