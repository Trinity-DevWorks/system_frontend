"use client";

import {
  stockFilterFieldRowClassName,
  useStockTableFilters,
} from "@/features/stock/components/StockTableFilters/StockTableFilters";
import { useRouter } from "@/i18n/navigation";
import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { formatTenantDate } from "@/lib/tenant-format";
import AppDataTable from "@/shared/components/tables/AppDataTable";
import { CheckOutlined, ExportOutlined, MergeCellsOutlined, MoreOutlined, WarningOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Dropdown, Form, Select, Spin, Tag, Tooltip, Typography } from "antd";
import { useTranslations } from "next-intl";
import { Suspense, useMemo, useState } from "react";
import {
  SHOP_ADDITIONS_QUERY_KEY,
  SYNC_STATUS_QUERY_KEY,
  approveShopAddition,
  fetchShopAdditions,
  mergeShopAddition,
} from "../api/sync.api";
import { useSyncStatus } from "../hooks/useSyncStatus";

/** Review type → the list page where the row can be fixed or removed. */
const LIST_PATH = {
  items: "/main/items",
  brands: "/main/brands",
  categories: "/main/categories",
  customer_groups: "/main/customer-groups",
  supplier_groups: "/main/supplier-groups",
  unit_groups: "/main/unit-groups",
  unit_of_measurements: "/main/unit-of-measurements",
};
const TYPES = Object.keys(LIST_PATH);

/**
 * Settings → Shop additions (cloud): items, brands, categories, groups and units that shop servers
 * added while offline. Approve makes the row a normal head-office row; a possible duplicate can be
 * merged into the head-office row (not items: an extra item is switched off in its own list).
 */
function ShopAdditionsTable() {
  const t = useTranslations("Sync");
  const tApiErrors = useTranslations("ApiErrors");
  const { message, modal } = App.useApp();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [type, setType] = useState(/** @type {string | undefined} */ (undefined));
  const [search, setSearch] = useState("");

  const { data, isPending, isFetching, refetch } = useQuery({
    queryKey: SHOP_ADDITIONS_QUERY_KEY,
    queryFn: fetchShopAdditions,
  });

  const approve = useMutation({
    mutationFn: approveShopAddition,
    onSuccess: () => {
      message.success(t("approved"));
      queryClient.invalidateQueries({ queryKey: SHOP_ADDITIONS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: SYNC_STATUS_QUERY_KEY });
    },
    onError: (error) => message.error(getLocalizedApiErrorMessage(tApiErrors, error) || t("approveFailed")),
  });

  const merge = useMutation({
    mutationFn: mergeShopAddition,
    onSuccess: () => {
      message.success(t("merged"));
      queryClient.invalidateQueries({ queryKey: SHOP_ADDITIONS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: SYNC_STATUS_QUERY_KEY });
    },
    onError: (error) => message.error(getLocalizedApiErrorMessage(tApiErrors, error) || t("mergeFailed")),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter(
      (row) =>
        (!type || row.type === type) &&
        (!q || `${row.code ?? ""} ${row.name ?? ""} ${row.branch_name ?? ""}`.toLowerCase().includes(q)),
    );
  }, [data, type, search]);

  const columns = useMemo(
    () => [
      {
        title: t("colType"),
        dataIndex: "type",
        key: "type",
        width: 150,
        render: (value) => <Tag className="!m-0">{t(`type_${value}`)}</Tag>,
      },
      {
        title: t("colCode"),
        dataIndex: "code",
        key: "code",
        width: 170,
        render: (value) =>
          value ? (
            <Typography.Text code className="text-xs">
              {value}
            </Typography.Text>
          ) : (
            "—"
          ),
      },
      { title: t("colName"), dataIndex: "name", key: "name", width: 240, ellipsis: true },
      {
        title: t("colDuplicate"),
        dataIndex: "possible_duplicate",
        key: "possible_duplicate",
        width: 240,
        render: (value) =>
          value ? (
            <Tooltip title={t("duplicateHelp")}>
              <Tag color="orange" icon={<WarningOutlined />} className="!m-0 max-w-full truncate">
                {[value.code, value.name].filter(Boolean).join(" · ")}
              </Tag>
            </Tooltip>
          ) : (
            "—"
          ),
      },
      { title: t("colBranch"), dataIndex: "branch_name", key: "branch_name", width: 170, render: (v) => v || "—" },
      {
        title: t("colAddedOn"),
        dataIndex: "created_at",
        key: "created_at",
        width: 160,
        render: (value) => formatTenantDate(value) || "—",
      },
      {
        title: t("colActions"),
        key: "actions",
        fixed: "end",
        width: 72,
        align: "center",
        render: (_, record) => (
          <Dropdown
            trigger={["click"]}
            menu={{
              items: [
                {
                  key: "approve",
                  label: t("actionApprove"),
                  icon: <CheckOutlined />,
                  disabled: approve.isPending,
                  onClick: () => approve.mutate({ type: record.type, id: record.id }),
                },
                ...(record.can_merge && record.possible_duplicate
                  ? [
                      {
                        key: "merge",
                        label: t("actionMerge"),
                        icon: <MergeCellsOutlined />,
                        disabled: merge.isPending,
                        onClick: () => {
                          const into = record.possible_duplicate;
                          modal.confirm({
                            title: t("mergeTitle"),
                            content: t("mergeConfirm", {
                              double: [record.code, record.name].filter(Boolean).join(" · "),
                              keep: [into.code, into.name].filter(Boolean).join(" · "),
                            }),
                            okText: t("actionMerge"),
                            onOk: () => merge.mutateAsync({ type: record.type, id: record.id, into: into.id }),
                          });
                        },
                      },
                    ]
                  : []),
                {
                  key: "open",
                  label: t("actionOpenList"),
                  icon: <ExportOutlined />,
                  onClick: () => router.push(LIST_PATH[record.type]),
                },
              ],
            }}
          >
            <Button type="text" size="small" icon={<MoreOutlined />} aria-label={t("actionMenu")} />
          </Dropdown>
        ),
      },
    ],
    [t, approve, merge, modal, router],
  );

  const summary = type ? [{ label: t("filterType"), value: t(`type_${type}`) }] : [];
  const { toggle: filterToggle, filterBar } = useStockTableFilters({
    activeCount: summary.length,
    summary,
    onClearAll: () => setType(undefined),
    children: (
      <div className={stockFilterFieldRowClassName}>
        <Form.Item label={t("filterType")}>
          <Select
            allowClear
            className="w-full"
            placeholder={t("allTypes")}
            value={type}
            onChange={setType}
            options={TYPES.map((value) => ({ value, label: t(`type_${value}`) }))}
          />
        </Form.Item>
      </div>
    ),
  });

  return (
    <AppDataTable
      tableId="shop-additions"
      columns={columns}
      dataSource={rows}
      rowKey={(row) => `${row.type}:${row.id}`}
      loading={isPending}
      refreshFetching={isFetching}
      onRetry={() => refetch()}
      emptyText={t("pageEmpty")}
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
      scrollX={1200}
    />
  );
}

export default function ShopAdditionsPage() {
  const t = useTranslations("Sync");
  const { data: status, isPending } = useSyncStatus();

  return (
    <div className="-m-1 flex h-full min-h-0 min-w-0 flex-1 flex-col p-0 sm:-m-2">
      {isPending ? (
        <div className="flex min-h-40 items-center justify-center">
          <Spin />
        </div>
      ) : status?.role !== "hub" ? (
        <Alert className="m-2" type="info" showIcon title={t("notHub")} />
      ) : (
        <Suspense
          fallback={
            <div className="flex min-h-40 items-center justify-center">
              <Spin />
            </div>
          }
        >
          <ShopAdditionsTable />
        </Suspense>
      )}
    </div>
  );
}
