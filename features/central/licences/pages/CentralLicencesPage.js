"use client";

import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { useCentralResourceAccess } from "@/lib/central-permissions";
import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";
import { invalidateTenantListQueries } from "@/lib/tables/tenantListCache";
import { useTenantPaginatedTable } from "@/lib/tables/useTenantPaginatedTable";
import { formatTenantDate, formatTenantDateTime } from "@/lib/tenant-format";
import AppDataTable from "@/shared/components/tables/AppDataTable";
import {
  DownloadOutlined,
  MoreOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { useQueryClient } from "@tanstack/react-query";
import {
  App,
  Button,
  Dropdown,
  Select,
  Spin,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import { useTranslations } from "next-intl";
import { Suspense, useMemo, useState } from "react";
import {
  CENTRAL_LICENCES_QUERY_KEY,
  downloadCentralLicence,
  fetchCentralLicences,
} from "../api/licences.api";
import LicenceIssueDrawer from "../components/LicenceIssueDrawer";

function CentralLicencesTable() {
  const t = useTranslations("CentralLicences");
  const tApiErrors = useTranslations("ApiErrors");
  const { notification, message } = App.useApp();
  const queryClient = useQueryClient();
  const access = useCentralResourceAccess("licences");
  const [status, setStatus] = useState(/** @type {string | null} */ (null));
  const [drawer, setDrawer] = useState(
    /** @type {{ from: Record<string, any> | null } | null} */ (null),
  );

  const extraParams = useMemo(() => (status ? { status } : {}), [status]);
  const table = useTenantPaginatedTable({
    queryKey: CENTRAL_LICENCES_QUERY_KEY,
    queryFn: fetchCentralLicences,
    extraParams,
    tableId: "central-licences",
    staleTime: QUERY_STALE_TIME.default,
    t,
    tApiErrors,
    notification,
  });

  const download = async (record) => {
    try {
      await downloadCentralLicence(record);
    } catch (err) {
      message.error(
        getLocalizedApiErrorMessage(tApiErrors, err) || t("downloadError"),
      );
    }
  };

  const columns = useMemo(
    () => [
      {
        title: t("colCompany"),
        key: "company",
        width: 260,
        fixed: "start",
        render: (_v, r) => (
          <div className="flex min-w-0 flex-col">
            <Typography.Text strong ellipsis>
              {r.company}
            </Typography.Text>
            <Typography.Text
              type="secondary"
              copyable={{ text: r.installation_id }}
              className="font-mono text-xs"
            >
              {r.installation_id}
            </Typography.Text>
          </div>
        ),
      },
      {
        title: t("colModules"),
        key: "modules",
        width: 300,
        render: (_v, r) =>
          !r.modules?.length ? (
            <Tag color="blue" className="!m-0">
              {t("allModules")}
            </Tag>
          ) : (
            <div className="flex flex-wrap gap-1">
              {r.modules.map((code) => (
                <Tag key={code} className="!m-0">
                  {code}
                </Tag>
              ))}
            </div>
          ),
      },
      {
        title: t("colLimits"),
        key: "limits",
        width: 150,
        render: (_v, r) =>
          r.max_users || r.max_branches ? (
            <div className="flex flex-col text-xs">
              {r.max_users ? (
                <span>{t("limitUsers", { max: r.max_users })}</span>
              ) : null}
              {r.max_branches ? (
                <span>{t("limitBranches", { max: r.max_branches })}</span>
              ) : null}
            </div>
          ) : (
            <Typography.Text type="secondary">{t("noLimit")}</Typography.Text>
          ),
      },
      {
        title: t("colEndsOn"),
        dataIndex: "expires_on",
        width: 150,
        render: (v, r) => (
          <div className="flex flex-col">
            <span>{formatTenantDate(v)}</span>
            <Typography.Text type="secondary" className="text-xs">
              {t("graceValue", { days: r.grace_days })}
            </Typography.Text>
          </div>
        ),
      },
      {
        title: t("colStatus"),
        key: "status",
        width: 110,
        render: (_v, r) =>
          r.is_expired ? (
            <Tag color="red" className="!m-0">
              {t("statusExpired")}
            </Tag>
          ) : (
            <Tag color="green" className="!m-0">
              {t("statusActive")}
            </Tag>
          ),
      },
      {
        title: t("colIssued"),
        dataIndex: "created_at",
        width: 170,
        render: (v) => (v ? formatTenantDateTime(v) : "—"),
      },
      {
        title: t("colNotes"),
        dataIndex: "notes",
        width: 220,
        render: (v) =>
          v ? (
            <Tooltip title={v}>
              <Typography.Text ellipsis className="max-w-52">
                {v}
              </Typography.Text>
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
                {
                  key: "download",
                  label: t("actionDownload"),
                  icon: <DownloadOutlined />,
                  onClick: () => download(r),
                },
                access.canAdd
                  ? {
                      key: "renew",
                      label: t("actionRenew"),
                      icon: <ReloadOutlined />,
                      onClick: () => setDrawer({ from: r }),
                    }
                  : null,
              ].filter(Boolean),
            }}
          >
            <Button
              type="text"
              size="small"
              icon={<MoreOutlined />}
              aria-label={t("colActions")}
            />
          </Dropdown>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers only use stable setters
    [t, access.canAdd],
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
      <Typography.Text type="secondary" className="px-1 text-xs">
        {t("hint")}
      </Typography.Text>
      <AppDataTable
        tableId="central-licences"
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
          onAdd: () => setDrawer({ from: null }),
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
              placeholder={t("filterAll")}
              aria-label={t("colStatus")}
              value={status ?? undefined}
              onChange={(value) => setStatus(value ?? null)}
              options={[
                { value: "active", label: t("statusActive") },
                { value: "expired", label: t("statusExpired") },
              ]}
            />
          ),
        }}
        stickyHeader
        scrollX={1300}
        enableColumnDrag
        pagination={table.pagination}
      />

      <LicenceIssueDrawer
        open={Boolean(drawer)}
        from={drawer?.from ?? null}
        onClose={() => setDrawer(null)}
        onIssued={(issued) => {
          setDrawer(null);
          invalidateTenantListQueries(queryClient, CENTRAL_LICENCES_QUERY_KEY);
          download(issued);
        }}
      />
    </div>
  );
}

/** Central → Licences: sign licence files for shop installs; the licence decides their modules. */
export default function CentralLicencesPage() {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col p-0">
      <Suspense
        fallback={
          <div className="flex min-h-40 items-center justify-center">
            <Spin />
          </div>
        }
      >
        <CentralLicencesTable />
      </Suspense>
    </div>
  );
}
