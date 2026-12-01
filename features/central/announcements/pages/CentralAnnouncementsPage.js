"use client";

import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { useCentralResourceAccess } from "@/lib/central-permissions";
import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";
import { invalidateTenantListQueries } from "@/lib/tables/tenantListCache";
import { useTenantPaginatedTable } from "@/lib/tables/useTenantPaginatedTable";
import { formatTenantDateTime } from "@/lib/tenant-format";
import AppDataTable from "@/shared/components/tables/AppDataTable";
import {
  BarChartOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  MailOutlined,
  MoreOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Button, Dropdown, Select, Spin, Tooltip, Typography } from "antd";
import { useTranslations } from "next-intl";
import { Suspense, useMemo, useState } from "react";
import {
  CENTRAL_ANNOUNCEMENTS_QUERY_KEY,
  deleteCentralAnnouncement,
  fetchCentralAnnouncements,
  publishCentralAnnouncement,
} from "../api/announcements.api";
import AnnouncementFormDrawer from "../components/AnnouncementFormDrawer";
import AnnouncementStatsDrawer from "../components/AnnouncementStatsDrawer";
import { renderAnnouncementStatus, renderAnnouncementType } from "../components/announcementStatus";

const STATUSES = ["draft", "scheduled", "live", "ended"];

function CentralAnnouncementsTable() {
  const t = useTranslations("CentralAnnouncements");
  const tApiErrors = useTranslations("ApiErrors");
  const { notification, message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const access = useCentralResourceAccess("announcements");
  const [status, setStatus] = useState(/** @type {string | null} */ (null));
  const [drawer, setDrawer] = useState(/** @type {{ record: Record<string, any> | null; readOnly: boolean } | null} */ (null));
  const [statsRecord, setStatsRecord] = useState(/** @type {Record<string, any> | null} */ (null));

  const extraParams = useMemo(() => (status ? { status } : {}), [status]);
  const table = useTenantPaginatedTable({
    queryKey: CENTRAL_ANNOUNCEMENTS_QUERY_KEY,
    queryFn: fetchCentralAnnouncements,
    extraParams,
    tableId: "central-announcements",
    staleTime: QUERY_STALE_TIME.default,
    t,
    tApiErrors,
    notification,
  });

  const refreshList = () => invalidateTenantListQueries(queryClient, CENTRAL_ANNOUNCEMENTS_QUERY_KEY);

  const publish = useMutation({
    mutationFn: ({ id, value }) => publishCentralAnnouncement(id, value),
    onSuccess: (_d, { value }) => message.success(value ? t("publishedMsg") : t("unpublishedMsg")),
    onError: (err) => message.error(getLocalizedApiErrorMessage(tApiErrors, err) || t("saveError")),
    onSettled: refreshList,
  });

  const remove = useMutation({
    mutationFn: (id) => deleteCentralAnnouncement(id),
    onSuccess: () => message.success(t("deletedMsg")),
    onError: (err) => message.error(getLocalizedApiErrorMessage(tApiErrors, err) || t("deleteError")),
    onSettled: refreshList,
  });

  const confirmDelete = (record) =>
    modal.confirm({
      title: t("deleteConfirmTitle"),
      content: t("deleteConfirmText"),
      okText: t("delete"),
      okButtonProps: { danger: true },
      cancelText: t("cancel"),
      onOk: () => remove.mutateAsync(record.id),
    });

  const columns = useMemo(
    () => [
      {
        title: t("colTitle"),
        key: "title",
        width: 320,
        fixed: "start",
        render: (_v, r) => (
          <div className="flex min-w-0 flex-col">
            <Typography.Text strong ellipsis>
              {r.title_en || r.title_ar}
            </Typography.Text>
            {r.title_en && r.title_ar ? (
              <Typography.Text type="secondary" ellipsis dir="rtl" className="text-xs">
                {r.title_ar}
              </Typography.Text>
            ) : null}
          </div>
        ),
      },
      { title: t("colType"), dataIndex: "type", width: 120, render: (v) => renderAnnouncementType(v, t) },
      { title: t("colStatus"), dataIndex: "status", width: 110, render: (v) => renderAnnouncementStatus(v, t) },
      {
        title: t("colAudience"),
        key: "audience",
        width: 200,
        render: (_v, r) => {
          const who =
            r.audience === "plans"
              ? t("audiencePlansCount", { count: r.plan_ids?.length ?? 0 })
              : r.audience === "selected"
                ? t("audienceTenantsCount", { count: r.tenant_ids?.length ?? 0 })
                : t("audienceAll");
          return (
            <div className="flex flex-col">
              <span>{who}</span>
              <Typography.Text type="secondary" className="text-xs">
                {r.user_scope === "admins" ? t("scopeAdmins") : t("scopeEveryone")}
              </Typography.Text>
            </div>
          );
        },
      },
      {
        title: t("colWindow"),
        key: "window",
        width: 230,
        render: (_v, r) => (
          <div className="flex flex-col text-xs">
            <span>{r.starts_at ? formatTenantDateTime(r.starts_at) : t("startNow")}</span>
            <Typography.Text type="secondary" className="text-xs">
              {r.ends_at ? `→ ${formatTenantDateTime(r.ends_at)}` : t("noEnd")}
            </Typography.Text>
          </div>
        ),
      },
      {
        title: t("colReach"),
        key: "reach",
        width: 150,
        render: (_v, r) => (
          <Tooltip title={t("reachTooltip", { seen: r.seen_count, read: r.read_count, dismissed: r.dismissed_count })}>
            <span className="tabular-nums">
              {r.seen_count} / {r.read_count} / {r.dismissed_count}
            </span>
          </Tooltip>
        ),
      },
      {
        title: t("colEmail"),
        key: "email",
        width: 90,
        align: "center",
        render: (_v, r) =>
          r.send_email ? (
            <Tooltip
              title={
                r.emailed_at
                  ? t("emailSentAt", { time: formatTenantDateTime(r.emailed_at), sent: r.email_sent_count, failed: r.email_failed_count })
                  : t("emailPending")
              }
            >
              <MailOutlined className={r.emailed_at ? "!text-[var(--ant-color-success)]" : "!text-[var(--ant-color-warning)]"} />
            </Tooltip>
          ) : (
            <Typography.Text type="secondary">{"—"}</Typography.Text>
          ),
      },
      {
        title: t("colActions"),
        key: "actions",
        fixed: "end",
        width: 72,
        align: "center",
        render: (_v, r) => (
          <Dropdown
            trigger={["click"]}
            menu={{
              items: [
                access.canEdit
                  ? { key: "edit", label: t("actionEdit"), icon: <EditOutlined />, onClick: () => setDrawer({ record: r, readOnly: false }) }
                  : { key: "view", label: t("actionView"), icon: <EyeOutlined />, onClick: () => setDrawer({ record: r, readOnly: true }) },
                { key: "stats", label: t("actionStats"), icon: <BarChartOutlined />, onClick: () => setStatsRecord(r) },
                access.canEdit
                  ? r.is_published
                    ? {
                        key: "unpublish",
                        label: t("actionUnpublish"),
                        icon: <EyeInvisibleOutlined />,
                        onClick: () => publish.mutate({ id: r.id, value: false }),
                      }
                    : {
                        key: "publish",
                        label: t("actionPublish"),
                        icon: <SendOutlined />,
                        onClick: () => publish.mutate({ id: r.id, value: true }),
                      }
                  : null,
                access.canDelete ? { type: "divider" } : null,
                access.canDelete
                  ? { key: "delete", label: t("actionDelete"), icon: <DeleteOutlined />, danger: true, onClick: () => confirmDelete(r) }
                  : null,
              ].filter(Boolean),
            }}
          >
            <Button type="text" size="small" icon={<MoreOutlined />} aria-label={t("colActions")} />
          </Dropdown>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers only use stable setters / mutations
    [t, access.canEdit, access.canDelete],
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
      <Typography.Text type="secondary" className="px-1 text-xs">
        {t("hint")}
      </Typography.Text>
      <AppDataTable
        tableId="central-announcements"
        columns={columns}
        dataSource={table.rows}
        rowKey="id"
        loading={table.isPending}
        refreshFetching={table.isFetching}
        onRetry={() => table.refetch()}
        emptyText={t("empty")}
        toolbar={{
          showSearch: true,
          enableClientSearch: false,
          onSearchChange: table.onSearchChange,
          showAdd: access.canAdd,
          onAdd: () => setDrawer({ record: null, readOnly: false }),
          showRefresh: true,
          onRefresh: () => table.refetch(),
          showExportExcel: false,
          showExportPdf: false,
          showImportExcel: false,
          extra: (
            <Select
              allowClear
              size="small"
              className="min-w-36"
              placeholder={t("filterAllStatuses")}
              aria-label={t("colStatus")}
              value={status ?? undefined}
              onChange={(value) => setStatus(value ?? null)}
              options={STATUSES.map((s) => ({ value: s, label: t(`status_${s}`) }))}
            />
          ),
        }}
        stickyHeader
        scrollX={1300}
        enableColumnDrag
        pagination={table.pagination}
      />

      <AnnouncementFormDrawer
        open={Boolean(drawer)}
        record={drawer?.record ?? null}
        readOnly={drawer?.readOnly ?? false}
        onClose={() => setDrawer(null)}
        onSaved={() => {
          setDrawer(null);
          refreshList();
        }}
      />
      <AnnouncementStatsDrawer record={statsRecord} onClose={() => setStatsRecord(null)} />
    </div>
  );
}

/** Central → Announcements: messages shown inside tenants as banners and in "What's new". */
export default function CentralAnnouncementsPage() {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col p-0">
      <Suspense
        fallback={
          <div className="flex min-h-40 items-center justify-center">
            <Spin />
          </div>
        }
      >
        <CentralAnnouncementsTable />
      </Suspense>
    </div>
  );
}
