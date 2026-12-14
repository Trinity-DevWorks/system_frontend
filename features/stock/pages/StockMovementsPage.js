"use client";

import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";

import AppDataTable from "@/shared/components/tables/AppDataTable";
import { useGlobalDrawer } from "@/lib/drawer/GlobalDrawerContext";
import { usePageDrawer } from "@/lib/drawer/usePageDrawer";
import { useResourceAccess } from "@/lib/permissions";
import { dayjsDatePattern } from "@/lib/tenant-format";
import { fetchWarehouseNames } from "@/features/warehouses/index";
import { useQuery } from "@tanstack/react-query";
import { App, DatePicker, Form, Select, Space, Spin } from "antd";
import { useTranslations } from "next-intl";
import { Suspense, useCallback, useMemo, useState } from "react";
import {
  formatStockFilterDateRange,
  stockFilterFieldRowClassName,
  useStockTableFilters,
} from "../components/StockTableFilters/StockTableFilters";
import { toId } from "@/shared/utils/id";
import { STOCK_MOVEMENT_TYPE_VALUES } from "../utils/stockMovementTypes";
import { getStockMovementTypeLabel } from "../utils/stockMovementTypes";
import {
  StockWarehouseViewSwitch,
  useWarehouseGroupedTable,
} from "../components/StockWarehouseGroupView";
import { getStockMovementTableColumns } from "../components/StockMovementsTable/getStockMovementTableColumns";
import { resolveStockMovementViewTarget } from "../utils/resolveStockMovementViewTarget";
import { useStockMovementsTableQuery } from "../queries/useStockMovementsTableQuery";
import { WAREHOUSES_LIST_QUERY_KEY } from "@/features/warehouses";

function StockMovementsTable() {
  const t = useTranslations("Stock");
  const tApiErrors = useTranslations("ApiErrors");
  const { notification } = App.useApp();
  const access = useResourceAccess("stock");
  const { openDrawer } = useGlobalDrawer();
  const { openViewDrawer } = usePageDrawer("stockMovements");

  const [warehouseFilter, setWarehouseFilter] = useState(/** @type {number | undefined} */ (undefined));
  const [typeFilter, setTypeFilter] = useState(/** @type {string | undefined} */ (undefined));
  const [dateRange, setDateRange] = useState(/** @type {[import("dayjs").Dayjs, import("dayjs").Dayjs] | null} */ (null));
  const [viewMode, setViewMode] = useState(/** @type {"list" | "warehouse"} */ ("warehouse"));

  const fromIso = dateRange?.[0]?.startOf("day").toISOString();
  const toIso = dateRange?.[1]?.endOf("day").toISOString();

  const { tableData: rawTableData, isPending, isFetching, refetch, pagination, onSearchChange } = useStockMovementsTableQuery({
    t,
    tApiErrors,
    notification,
    warehouseId: warehouseFilter,
    movementType: typeFilter,
    from: fromIso,
    to: toIso,
  });

  const warehousesQuery = useQuery({
    queryKey: WAREHOUSES_LIST_QUERY_KEY,
    queryFn: fetchWarehouseNames,
    staleTime: QUERY_STALE_TIME.catalog,
  });

  const tableData = useMemo(() => {
    const mapped = rawTableData.map((row) => ({
      ...row,
      item_code: row?.item?.item_code ?? "",
      item_name: row?.item?.name ?? "",
      type_label: getStockMovementTypeLabel(t, row?.type),
    }));
    if (viewMode !== "warehouse") return mapped;
    return [...mapped].sort((a, b) => String(a.warehouse_id ?? "").localeCompare(String(b.warehouse_id ?? "")));
  }, [rawTableData, t, viewMode]);

  const warehouseFilterOptions = useMemo(
    () => [
      { value: "", label: t("filterAllWarehouses") },
      ...(warehousesQuery.data ?? []).map((w) => ({
        value: w.id,
        label: String(w.name ?? w.id),
      })),
    ],
    [warehousesQuery.data, t],
  );

  const typeFilterOptions = useMemo(
    () => [
      { value: "", label: t("filterAllTypes") },
      ...STOCK_MOVEMENT_TYPE_VALUES.map((value) => ({
        value,
        label: getStockMovementTypeLabel(t, value),
      })),
    ],
    [t],
  );

  const warehouseLabel = useMemo(() => {
    if (warehouseFilter == null) return null;
    return warehouseFilterOptions.find((o) => o.value === warehouseFilter)?.label ?? String(warehouseFilter);
  }, [warehouseFilter, warehouseFilterOptions]);

  const typeLabel = useMemo(() => {
    if (!typeFilter) return null;
    return typeFilterOptions.find((o) => o.value === typeFilter)?.label ?? typeFilter;
  }, [typeFilter, typeFilterOptions]);

  const dateRangeLabel = useMemo(
    () => formatStockFilterDateRange(dateRange?.[0], dateRange?.[1]),
    [dateRange],
  );

  const clearAllFilters = useCallback(() => {
    setWarehouseFilter(undefined);
    setTypeFilter(undefined);
    setDateRange(null);
  }, []);

  const filterSummary = useMemo(() => {
    /** @type {import("../components/StockTableFilters/StockTableFilters").StockFilterSummaryLine[]} */
    const lines = [];
    if (warehouseLabel) lines.push({ label: t("filterWarehouse"), value: warehouseLabel });
    if (typeLabel) lines.push({ label: t("filterType"), value: typeLabel });
    if (dateRangeLabel) lines.push({ label: t("filterDateRange"), value: dateRangeLabel });
    return lines;
  }, [dateRangeLabel, t, typeLabel, warehouseLabel]);

  const handleView = useCallback(
    (record) => {
      const target = resolveStockMovementViewTarget(
        /** @type {Record<string, unknown>} */ (record),
      );
      if (!target) {
        notification.warning({
          title: t("movementViewUnavailableTitle"),
          description: t("movementViewUnavailableContent"),
        });
        return;
      }
      if (target.kind === "transfer") {
        openViewDrawer({ id: target.transferId });
        return;
      }
      openViewDrawer(/** @type {Record<string, unknown>} */ (record));
    },
    [notification, openViewDrawer, t],
  );

  const columns = useMemo(
    () =>
      getStockMovementTableColumns(t, {
        onView: access.canView ? handleView : undefined,
      }),
    [t, access.canView, handleView],
  );

  const grouped = useWarehouseGroupedTable({
    enabled: viewMode === "warehouse",
    rows: tableData,
    columns,
    t,
  });

  const { toggle: filterToggle, filterBar } = useStockTableFilters({
    activeCount: filterSummary.length,
    summary: filterSummary,
    onClearAll: clearAllFilters,
    children: (
      <div className={stockFilterFieldRowClassName}>
        <Form.Item label={t("filterWarehouse")}>
          <Select
            className="w-full"
            value={warehouseFilter ?? ""}
            options={warehouseFilterOptions}
            loading={warehousesQuery.isPending}
            onChange={(v) => setWarehouseFilter(v === "" ? undefined : Number(v))}
          />
        </Form.Item>
        <Form.Item label={t("filterType")}>
          <Select
            className="w-full"
            value={typeFilter ?? ""}
            options={typeFilterOptions}
            onChange={(v) => setTypeFilter(v === "" ? undefined : String(v))}
          />
        </Form.Item>
        <Form.Item label={t("filterDateRange")}>
          <DatePicker.RangePicker
            className="w-full"
            value={dateRange}
            onChange={(range) => setDateRange(range ?? null)}
            allowEmpty={[true, true]}
            format={dayjsDatePattern()}
          />
        </Form.Item>
      </div>
    ),
  });

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <AppDataTable
        tableId="stock-movements"
        columns={grouped.columns}
        dataSource={grouped.dataSource}
        rowKey={grouped.resolveRowKey("id")}
        rowClassName={grouped.rowClassName}
        onRow={grouped.onRow}
        onTableChange={grouped.onTableChange}
        loading={isPending}
        refreshFetching={isFetching}
        onRetry={() => refetch()}
        emptyText={t("movementsEmpty")}
        toolbar={{
          showSearch: true,
          enableClientSearch: false,
          onSearchChange,
          showRefresh: true,
          onRefresh: () => refetch(),
          showAdd: access.canAdd,
          onAdd: () => openDrawer({ featureId: "stockAdjustments", mode: "create" }),
          addLabel: t("toolbarAdjust"),
          extra: (
            <Space size="small" wrap>
              <StockWarehouseViewSwitch value={viewMode} onChange={setViewMode} t={t} />
              {filterToggle}
            </Space>
          ),
          filterBar,
        }}
        stickyHeader
        scrollX={1600}
        pagination={pagination}
      />
    </div>
  );
}

export default function StockMovementsPage() {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col p-0">
      <Suspense
        fallback={
          <div className="flex min-h-40 items-center justify-center">
            <Spin />
          </div>
        }
      >
        <StockMovementsTable />
      </Suspense>
    </div>
  );
}
