"use client";

import {
  stockFilterFieldRowClassName,
  useStockTableFilters,
} from "@/features/stock/components/StockTableFilters/StockTableFilters";
import { formatDateTime } from "@/lib/record-lock/formatLockTime";
import { formatTenantDate } from "@/lib/tenant-format";
import AppDataTable from "@/shared/components/tables/AppDataTable";
import { useQuery } from "@tanstack/react-query";
import { Alert, Form, Select, Spin, Tag, Tooltip, Typography } from "antd";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { SHOP_SERVERS_QUERY_KEY, fetchShopServers } from "../api/sync.api";
import { useSyncStatus } from "../hooks/useSyncStatus";

/** The shop sends a heartbeat every ~20 s: refresh at the same pace. */
const REFRESH_MS = 20_000;
const STATUSES = ["online", "offline", "retired"];
const STATUS_COLOR = { online: "green", offline: "red", retired: "default" };

/**
 * Settings → Shop servers (cloud): each branch's shop PC and whether its live link to the cloud
 * is up. Online = a heartbeat in the last minute. Offline shops' data is view only in the cloud.
 */
function ShopServersTable() {
  const t = useTranslations("Sync");
  const [status, setStatus] = useState(/** @type {string | undefined} */ (undefined));
  const [search, setSearch] = useState("");

  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: SHOP_SERVERS_QUERY_KEY,
    queryFn: fetchShopServers,
    refetchInterval: REFRESH_MS,
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter(
      (row) =>
        (!status || row.status === status) &&
        (!q || `${row.name} ${row.branch_name ?? ""} ${row.app_version ?? ""}`.toLowerCase().includes(q)),
    );
  }, [data, status, search]);

  const columns = useMemo(
    () => [
      { title: t("colServer"), dataIndex: "name", key: "name", width: 220, ellipsis: true },
      { title: t("colShopBranch"), dataIndex: "branch_name", key: "branch_name", width: 180, render: (v) => v || "—" },
      {
        title: t("colStatus"),
        dataIndex: "status",
        key: "status",
        width: 130,
        render: (value, record) => (
          <Tooltip
            title={
              value === "retired"
                ? t("retiredHint")
                : record.link_seen_at
                  ? t("lastHeartbeat", { time: formatDateTime(record.link_seen_at) })
                  : t("neverLinked")
            }
          >
            <Tag color={STATUS_COLOR[value]} className="!m-0">
              {t(`status_${value}`)}
            </Tag>
          </Tooltip>
        ),
      },
      {
        title: t("colLastSync"),
        dataIndex: "last_sync_at",
        key: "last_sync_at",
        width: 150,
        render: (value) => formatDateTime(value) || t("neverSynced"),
      },
      {
        title: t("colSyncedThrough"),
        dataIndex: "synced_through",
        key: "synced_through",
        width: 150,
        render: (value) => formatTenantDate(value) || "—",
      },
      {
        title: t("colVersion"),
        dataIndex: "app_version",
        key: "app_version",
        width: 120,
        render: (value) =>
          value ? (
            <Typography.Text code className="text-xs">
              {value}
            </Typography.Text>
          ) : (
            "—"
          ),
      },
      {
        title: t("colConnectedOn"),
        dataIndex: "connected_at",
        key: "connected_at",
        width: 150,
        render: (value) => formatTenantDate(value) || "—",
      },
    ],
    [t],
  );

  const summary = status ? [{ label: t("colStatus"), value: t(`status_${status}`) }] : [];
  const { toggle: filterToggle, filterBar } = useStockTableFilters({
    activeCount: summary.length,
    summary,
    onClearAll: () => setStatus(undefined),
    children: (
      <div className={stockFilterFieldRowClassName}>
        <Form.Item label={t("colStatus")}>
          <Select
            allowClear
            className="w-full"
            placeholder={t("allStatuses")}
            value={status}
            onChange={setStatus}
            options={STATUSES.map((value) => ({ value, label: t(`status_${value}`) }))}
          />
        </Form.Item>
      </div>
    ),
  });

  return (
    <AppDataTable
      tableId="shop-servers"
      columns={columns}
      dataSource={rows}
      rowKey="id"
      loading={isPending}
      refreshFetching={isFetching}
      onRetry={() => refetch()}
      emptyText={t("serversEmpty")}
      toolbar={{
        showSearch: true,
        enableClientSearch: false,
        onSearchChange: setSearch,
        extra: filterToggle,
        filterBar,
        showRefresh: true,
        onRefresh: () => refetch(),
      }}
      stickyHeader
      scrollX={1100}
    />
  );
}

export default function ShopServersPage() {
  const t = useTranslations("Sync");
  const { data: syncStatus, isPending } = useSyncStatus();

  return (
    <div className="-m-1 flex h-full min-h-0 min-w-0 flex-1 flex-col p-0 sm:-m-2">
      {isPending ? (
        <div className="flex min-h-40 items-center justify-center">
          <Spin />
        </div>
      ) : syncStatus?.role !== "hub" ? (
        <Alert className="m-2" type="info" showIcon title={t("notHub")} />
      ) : (
        <ShopServersTable />
      )}
    </div>
  );
}
