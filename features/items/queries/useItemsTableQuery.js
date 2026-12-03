/**
 * Items list query with server-side pagination and search.
 *
 * Used by:
 * - app/[locale]/main/items/page.js
 */

import { ITEMS_LIST_QUERY_KEY } from "./itemsQueryKeys";
import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";
import { getItemTypeLabel } from "../api/itemTypes.api";
import { fetchItems } from "../api/items.api";
import { useTenantPaginatedTable } from "@/lib/tables/useTenantPaginatedTable";
import { useMemo } from "react";
import { getItemStatusLabel } from "../components/ItemTable/getItemTableColumns";

/**
 * @param {{
 *   t: (key: string) => string;
 *   tApiErrors: (key: string) => string;
 *   notification: ReturnType<typeof import("antd").App.useApp>["notification"];
 *   hideVariants?: boolean;
 * }} args
 */
export function useItemsTableQuery({ t, tApiErrors, notification, hideVariants = false }) {
  const table = useTenantPaginatedTable({
    extraParams: hideVariants ? { hide_variants: 1 } : undefined,
    queryKey: ITEMS_LIST_QUERY_KEY,
    queryFn: fetchItems,
    staleTime: QUERY_STALE_TIME.items,
    tableId: "items",
    t,
    tApiErrors,
    notification,
  });

  const tableData = useMemo(
    () =>
      table.rows.map((row) => ({
        ...row,
        is_active_label: getItemStatusLabel(row?.is_active, t),
        item_type_label: getItemTypeLabel(row?.item_type, t),
      })),
    [table.rows, t],
  );

  return {
    tableData,
    isPending: table.isPending,
    isFetching: table.isFetching,
    refetch: table.refetch,
    handleRefresh: table.refetch,
    refreshFetching: table.isFetching,
    pagination: table.pagination,
    onSearchChange: table.onSearchChange,
  };
}
