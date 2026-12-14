
"use client";

import LinesGrid from "@/shared/components/lines-grid/LinesGrid";
import { drawerSelectGetPopup } from "@/shared/components/resource-drawer/drawerFormUtils";
import { isPersistedEntityId } from "@/lib/entityId";
import { formatTenantMoneyWithSymbol, formatTenantNumber } from "@/lib/tenant-format";
import { ClearOutlined, CopyOutlined, DashboardOutlined, DeleteOutlined, EyeOutlined } from "@ant-design/icons";
import { App, Checkbox, Input, Select, Tooltip } from "antd";
import TenantNumberInput from "@/shared/components/inputs/TenantNumberInput";
import LinePriceInput from "@/shared/components/lines-grid/LinePriceInput";
import { linePriceFromPrimary, manualLinePrice } from "@/lib/currency/documentExchangeRate";
import ServerSearchSelect from "@/shared/components/selects/ServerSearchSelect";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { useTranslations } from "next-intl";
import { SI_BASE_UOM, isSalesInvoiceLineEmpty, mapSalesInvoiceItemOption, salesInvoiceLinePatchFromBarcodeLookup, salesInvoiceLinePatchFromItemPick, salesInvoiceSelectFilter, salesInvoiceWarehouseCodeLabel } from "../../utils/salesInvoiceDrawerUtils";
import { previewLineAmounts, previewLineTaxRate } from "../../utils/salesInvoiceTax";
import {
  useSalesInvoiceItemAvailability,
  useSalesInvoiceLineUomOptions,
} from "../../queries/useSalesInvoiceDrawerData";
import { toId } from "@/shared/utils/id";
import { ITEMS_LIST_QUERY_KEY, lookupItemByBarcode } from "@/features/items";
import { rememberRecentSelectorOption } from "@/lib/recentSelectorOptions";
import {
  fetchSalesInvoiceItemSelectorPage,
  SALES_INVOICE_ITEM_RECENT_KIND,
  SALES_INVOICE_ITEM_SELECTOR_PARAMS,
} from "../../api/salesInvoiceSelectors.api";
import { SiFocusStop } from "./salesInvoiceDrawerKeyboard";
import BundleComponentsField from "@/features/sales-documents/components/BundleComponentsField";
import SerialNumbersField from "@/features/stock/components/SerialNumbersField";

/**
 * @param {{
 *   itemId?: string;
 *   value?: number | string;
 *   readOnly: boolean;
 *   t: (key: string) => string;
 *   onChange: (value: number | string, option?: Record<string, unknown>) => void;
 *   onCatalogDefaults?: (option: Record<string, unknown>) => void;
 *   onCatalogReprice?: (option: Record<string, unknown>) => void;
 *   catalogReloadKey?: number;
 * }} props
 */
function SalesInvoiceLineUomField({
  itemId,
  value,
  readOnly,
  t,
  onChange,
  onCatalogDefaults,
  onCatalogReprice,
  catalogReloadKey = 0,
}) {
  const { options, pending } = useSalesInvoiceLineUomOptions({
    itemId,
    t,
    enabled: !readOnly && isPersistedEntityId(itemId),
  });
  const appliedItemRef = useRef(/** @type {string | null} */ (null));
  const appliedReloadRef = useRef(0);

  useEffect(() => {
    appliedReloadRef.current = 0;
  }, [itemId]);

  useEffect(() => {
    if (itemId == null) {
      appliedItemRef.current = null;
      return;
    }
    if (readOnly || pending || appliedItemRef.current === itemId) return;
    const preferred = options.find((row) => row.is_default_sale) ?? options.find((row) => row.is_base);
    appliedItemRef.current = itemId;
    if (preferred) onCatalogDefaults?.(preferred);
  }, [itemId, pending, readOnly, options, onCatalogDefaults]);

  useEffect(() => {
    if (!catalogReloadKey || readOnly || pending) return;
    if (appliedReloadRef.current === catalogReloadKey) return;
    const current =
      options.find((row) => row.value === value || String(row.value) === String(value)) ??
      options.find((row) => row.is_default_sale) ??
      options.find((row) => row.is_base);
    appliedReloadRef.current = catalogReloadKey;
    if (current) onCatalogReprice?.(current);
  }, [catalogReloadKey, onCatalogReprice, options, pending, readOnly, value]);

  const selectValue = useMemo(() => {
    if (value != null && value !== SI_BASE_UOM) return value;
    return options.find((row) => row.is_base)?.value;
  }, [options, value]);

  return (
    <Select
      showSearch
      optionFilterProp="label"
      filterOption={salesInvoiceSelectFilter}
      className="w-full"
      placeholder={t("lineUom")}
      value={selectValue}
      options={options}
      loading={pending}
      disabled={readOnly || itemId == null}
      getPopupContainer={drawerSelectGetPopup}
      onChange={(next) => {
        const matched = options.find(
          (row) => row.value === next || String(row.value) === String(next),
        );
        onChange(next, matched);
      }}
    />
  );
}

/**
 * @param {{
 *   itemId?: string;
 *   warehouseId?: number;
 *   value?: number;
 *   trackInventory?: boolean;
 *   headerWarehouseId?: number;
 *   warehouseOptions: { value: number; label: string }[];
 *   readOnly: boolean;
 *   t: (key: string) => string;
 *   onChange: (value: number | undefined) => void;
 * }} props
 */
function SalesInvoiceLineWarehouseField({
  itemId,
  warehouseId,
  value,
  trackInventory,
  headerWarehouseId,
  warehouseOptions,
  readOnly,
  t,
  onChange,
}) {
  const { rows, pending } = useSalesInvoiceItemAvailability({
    itemId,
    enabled: Boolean(trackInventory) && isPersistedEntityId(itemId),
  });

  const options = useMemo(() => {
    if (!trackInventory) {
      return warehouseOptions;
    }
    const byId = new Map();
    for (const row of rows) {
      const id = toId(row.warehouse_id);
      const code =
        salesInvoiceWarehouseCodeLabel(row.warehouse) ||
        String(row.warehouse?.name ?? id);
      byId.set(id, {
        value: id,
        label: `${code} (${formatTenantNumber(row.on_hand, { decimals: 6, trimTrailingZeros: true })})`,
        searchText: `${row.warehouse?.shortcut_name ?? ""} ${row.warehouse?.name ?? ""}`,
      });
    }
    if (headerWarehouseId != null && !byId.has(toId(headerWarehouseId))) {
      const header = warehouseOptions.find((w) => Number(w.value) === toId(headerWarehouseId));
      if (header) byId.set(toId(headerWarehouseId), header);
    }
    if (warehouseId != null && !byId.has(toId(warehouseId))) {
      const current = warehouseOptions.find((w) => Number(w.value) === toId(warehouseId));
      if (current) byId.set(toId(warehouseId), current);
    }
    return [...byId.values()];
  }, [trackInventory, rows, warehouseOptions, headerWarehouseId, warehouseId]);

  return (
    <Select
      allowClear={!trackInventory}
      showSearch
      optionFilterProp="label"
      filterOption={salesInvoiceSelectFilter}
      className="w-full"
      placeholder={t("lineWarehousePlaceholder")}
      value={value}
      options={options}
      loading={pending}
      disabled={readOnly || itemId == null}
      getPopupContainer={drawerSelectGetPopup}
      onChange={(next) => onChange(next ?? undefined)}
    />
  );
}

/**
 * @param {{
 *   itemId?: string;
 *   warehouseId?: number;
 *   value?: number;
 *   trackLots?: boolean;
 *   readOnly: boolean;
 *   t: (key: string) => string;
 *   onChange: (value: number | undefined) => void;
 * }} props
 */
function SalesInvoiceLineLotField({ itemId, warehouseId, value, trackLots, readOnly, t, onChange }) {
  const { rows, pending } = useSalesInvoiceItemAvailability({
    itemId,
    enabled: Boolean(trackLots) && isPersistedEntityId(itemId),
  });

  const options = useMemo(() => {
    const warehouse = rows.find((row) => toId(row.warehouse_id) === toId(warehouseId));
    return (warehouse?.lots ?? []).map((lot) => ({
      value: lot.id,
      label: lot.expiry_date ? `${lot.lot_number} (${lot.expiry_date})` : String(lot.lot_number ?? lot.id),
    }));
  }, [rows, warehouseId]);

  if (!trackLots) {
    return <span className="item-lines-readonly-uom">{"\u2014"}</span>;
  }

  return (
    <Select
      showSearch
      optionFilterProp="label"
      className="w-full"
      placeholder={t("lineLotPlaceholder")}
      value={value}
      options={options}
      loading={pending}
      disabled={readOnly || itemId == null || warehouseId == null}
      getPopupContainer={drawerSelectGetPopup}
      onChange={(next) => onChange(next ?? undefined)}
    />
  );
}

/**
 * @param {{
 *   lines: import("../../utils/salesInvoiceDrawerUtils").SalesInvoiceLineFormRow[];
 *   readOnly: boolean;
 *   itemOptions?: { value: string; label: string; track_inventory?: boolean; track_lots?: boolean; vat_percentage?: number }[];
 *   taxContext: {
 *     taxEnabled: boolean;
 *     pricesIncludeTax: boolean;
 *     customerExempt: boolean;
 *     settings: { priceDecimalPlaces?: number; priceRoundingMode?: string };
 *   };
 *   warehouseOptions: { value: number; label: string }[];
 *   headerWarehouseId?: number;
 *   canAddLine: boolean;
 *   canViewItem?: boolean;
 *   onPatchLine: (index: number, patch: Partial<import("../../utils/salesInvoiceDrawerUtils").SalesInvoiceLineFormRow>) => void;
 *   onClearLine: (index: number) => void;
 *   onRemoveLine: (index: number) => void;
 *   onDuplicateLine?: (index: number) => void;
 *   lineKeyboardActionsRef?: import("react").MutableRefObject<{ duplicateLine?: (index: number) => void }>;
 *   onAddLine: () => void;
 *   onViewItem?: (itemId: string) => void;
 *   pricing?: import("@/shared/components/lines-grid/LinePriceInput").LinePricing;
 *   rateBanner?: import("react").ReactNode;
 *   t: (key: string, values?: Record<string, unknown>) => string;
 * }} props
 */
export default function SalesInvoiceLineEditor({
  lines,
  readOnly,
  pricing = { rate: 1, foreign: false, primaryCode: "", currencyCode: "" },
  itemOptions = [],
  taxContext = {
    taxEnabled: true,
    pricesIncludeTax: false,
    customerExempt: false,
    settings: { priceDecimalPlaces: 2, priceRoundingMode: "half_up" },
  },
  warehouseOptions,
  headerWarehouseId,
  canAddLine,
  canViewItem = true,
  onPatchLine,
  onClearLine,
  onRemoveLine,
  onDuplicateLine,
  lineKeyboardActionsRef,
  onAddLine,
  onViewItem,
  rateBanner = null,
  t,
}) {
  const tApiErrors = useTranslations("ApiErrors");
  const { notification } = App.useApp();
  const priceDecimals = taxContext.settings?.priceDecimalPlaces ?? 2;
  const catalogPrice = (primaryPrice) => linePriceFromPrimary(primaryPrice, pricing.rate, priceDecimals);
  const [barcodePendingIndex, setBarcodePendingIndex] = useState(/** @type {number | null} */ (null));
  const [selectedLineIndexes, setSelectedLineIndexes] = useState(() => new Set());
  const visibleSelectedLineIndexes = useMemo(() => {
    let stale = false;
    for (const index of selectedLineIndexes) {
      if (index >= lines.length) {
        stale = true;
        break;
      }
    }
    if (!stale) return selectedLineIndexes;
    return new Set([...selectedLineIndexes].filter((index) => index < lines.length));
  }, [selectedLineIndexes, lines.length]);
  /** Last barcode successfully applied per line — used so only a true rescan bumps qty. */
  const lastAppliedBarcodeRef = useRef(/** @type {Record<number, string>} */ ({}));

  useEffect(() => {
    const committed = lastAppliedBarcodeRef.current;
    for (const key of Object.keys(committed)) {
      const index = Number(key);
      if (index >= lines.length || isSalesInvoiceLineEmpty(lines[index])) {
        delete committed[index];
      }
    }
  }, [lines]);

  const clearCommittedBarcode = (index) => {
    delete lastAppliedBarcodeRef.current[index];
  };

  const restoreCommittedBarcode = (index, currentValue) => {
    const committed = lastAppliedBarcodeRef.current[index];
    if (!committed) return;
    if (String(currentValue ?? "").trim() !== "") return;
    onPatchLine(index, { barcode: committed });
  };

  const allLinesSelected = lines.length > 0 && visibleSelectedLineIndexes.size === lines.length;
  const someLinesSelected = visibleSelectedLineIndexes.size > 0 && !allLinesSelected;

  const toggleLineSelected = (index, checked) => {
    setSelectedLineIndexes((prev) => {
      const next = new Set(prev);
      if (checked) next.add(index);
      else next.delete(index);
      return next;
    });
  };

  const toggleAllLinesSelected = useCallback((checked) => {
    setSelectedLineIndexes(
      checked ? new Set(Array.from({ length: lines.length }, (_, index) => index)) : new Set(),
    );
  }, [lines.length]);

  const handleDuplicateLine = useCallback(
    (index) => {
      if (readOnly || !onDuplicateLine) return;
      const committed = lastAppliedBarcodeRef.current;
      const nextCommitted = /** @type {Record<number, string>} */ ({});
      for (const [key, value] of Object.entries(committed)) {
        const at = Number(key);
        if (at > index) nextCommitted[at + 1] = value;
        else nextCommitted[at] = value;
      }
      if (committed[index]) nextCommitted[index + 1] = committed[index];
      lastAppliedBarcodeRef.current = nextCommitted;
      setSelectedLineIndexes((prev) => {
        if (prev.size === 0) return prev;
        const next = new Set();
        for (const selected of prev) {
          next.add(selected > index ? selected + 1 : selected);
        }
        return next;
      });
      onDuplicateLine(index);
    },
    [onDuplicateLine, readOnly],
  );

  useEffect(() => {
    const actionsRef = lineKeyboardActionsRef;
    if (!actionsRef) return;
    const actions = actionsRef.current;
    actions.duplicateLine = handleDuplicateLine;
    return () => {
      if (actions.duplicateLine === handleDuplicateLine) {
        delete actions.duplicateLine;
      }
    };
  }, [handleDuplicateLine, lineKeyboardActionsRef]);

  const getRowMenuItems = useCallback(
    (line, index) => {
      const row = /** @type {import("../../utils/salesInvoiceDrawerUtils").SalesInvoiceLineFormRow} */ (line);
      const hasItem = row.item_id != null && String(row.item_id).trim() !== "";
      const lineEmpty = isSalesInvoiceLineEmpty(row);
      const deleteBlocked = lines.length <= 1;

      return [
        {
          key: "view-item",
          icon: <EyeOutlined />,
          label: t("lineMenuViewItem"),
          disabled: !hasItem || !canViewItem || !onViewItem,
          onClick: () => {
            if (!hasItem || !onViewItem) return;
            onViewItem(String(row.item_id));
          },
        },
        {
          key: "duplicate-row",
          icon: <CopyOutlined />,
          label: t("lineMenuDuplicateRow"),
          disabled: readOnly || !onDuplicateLine,
          extra: t("lineMenuDuplicateShortcut"),
          onClick: () => handleDuplicateLine(index),
        },
        {
          key: "clear-row",
          icon: <ClearOutlined />,
          label: t("lineMenuClearRow"),
          disabled: readOnly || lineEmpty,
          onClick: () => {
            if (readOnly || lineEmpty) return;
            setSelectedLineIndexes((prev) => {
              if (!prev.has(index)) return prev;
              const next = new Set(prev);
              next.delete(index);
              return next;
            });
            clearCommittedBarcode(index);
            onClearLine(index);
          },
        },
        { type: "divider" },
        {
          key: "delete-row",
          icon: <DeleteOutlined />,
          danger: true,
          label: t("lineMenuDeleteRow"),
          disabled: readOnly || deleteBlocked,
          title: deleteBlocked ? t("lineMenuDeleteFirstDisabled") : undefined,
          onClick: () => {
            if (readOnly || deleteBlocked) return;
            setSelectedLineIndexes((prev) => {
              const next = new Set();
              for (const selected of prev) {
                if (selected === index) continue;
                next.add(selected > index ? selected - 1 : selected);
              }
              return next;
            });
            const committed = lastAppliedBarcodeRef.current;
            const nextCommitted = /** @type {Record<number, string>} */ ({});
            for (const [key, value] of Object.entries(committed)) {
              const at = Number(key);
              if (at === index) continue;
              nextCommitted[at > index ? at - 1 : at] = value;
            }
            lastAppliedBarcodeRef.current = nextCommitted;
            onRemoveLine(index);
          },
        },
      ];
    },
    [
      canViewItem,
      handleDuplicateLine,
      lines.length,
      onClearLine,
      onDuplicateLine,
      onRemoveLine,
      onViewItem,
      readOnly,
      t,
    ],
  );

  const resolvedItemOptions = useMemo(() => {
    const byId = new Map();
    for (const option of itemOptions) {
      if (option?.value == null || option.value === "") continue;
      byId.set(String(option.value), option);
    }
    for (const line of lines) {
      const id = line.item_id != null ? String(line.item_id) : "";
      if (!id) continue;
      const existing = byId.get(id);
      byId.set(id, {
        value: id,
        label: line.item_label?.trim() || existing?.label || id,
        track_inventory: Boolean(line.track_inventory ?? existing?.track_inventory),
        track_lots: Boolean(line.track_lots ?? existing?.track_lots),
        track_serials: Boolean(line.track_serials ?? existing?.track_serials),
        vat_percentage:
          line.vat_percentage != null
            ? Number(line.vat_percentage)
            : existing?.vat_percentage,
        name: existing?.name,
        description: line.description || existing?.description,
      });
    }
    return [...byId.values()];
  }, [itemOptions, lines]);

  const tSerials = useTranslations("SerialNumbers");
  const tScale = useTranslations("ScaleBarcodes");
  const showSerialColumn = lines.some((line) => line.track_serials);
  const showLotColumn = lines.some((line) => line.track_lots || line.lot_id != null);

  const columns = useMemo(
    () => [
      {
        key: "line_no",
        label: (
          <span className="item-lines-line-no-header">
            <Checkbox
              checked={allLinesSelected}
              indeterminate={someLinesSelected}
              disabled={readOnly || lines.length === 0}
              tabIndex={-1}
              aria-label={t("lineSelectAll")}
              onChange={(event) => toggleAllLinesSelected(event.target.checked)}
            />
            <span>{t("lineNo")}</span>
          </span>
        ),
        width: "56px",
      },
      { key: "barcode", label: t("lineBarcode"), width: "minmax(180px, 0.55fr)" },
      { key: "item", label: t("lineItem"), width: "minmax(150px, 0.7fr)" },
      { key: "uom", label: t("lineUom"), width: "120px" },
      { key: "conversion", label: t("lineConversion"), width: "30px" },
      { key: "warehouse", label: t("lineWarehouse"), width: "minmax(140px, 0.7fr)" },
      ...(showLotColumn ? [{ key: "lot", label: t("lineLot"), width: "80px" }] : []),
      ...(showSerialColumn ? [{ key: "serials", label: tSerials("column"), width: "110px" }] : []),
      { key: "quantity", label: t("lineQuantity"), width: "120px" },
      { key: "unit_price", label: t("lineUnitPrice"), width: "120px" },
      { key: "discount_percent", label: t("lineDiscountPercent"), width: "90px" },
      { key: "tax_rate", label: t("lineTaxRate"), width: "40px" },
      { key: "line_total", label: t("lineTotal"), width: "140px" },
    ],
    [allLinesSelected, lines.length, readOnly, showLotColumn, someLinesSelected, showSerialColumn, t, tSerials, toggleAllLinesSelected],
  );

  const handleLineBarcodeSearch = async (index, rawCode, row) => {
    const code = String(rawCode ?? "").trim();
    if (!code || readOnly || barcodePendingIndex != null) return;
    setBarcodePendingIndex(index);
    try {
      const result = /** @type {{ item?: Record<string, unknown>; item_uom?: Record<string, unknown>; scale?: Record<string, any> }} */ (
        await lookupItemByBarcode(code)
      );
      const item = result?.item;
      if (!item?.id) return;
      if (item.allow_sale === false) {
        notification.error({
          title: t("linesTitle"),
          description: tApiErrors("codes.SALES_INVOICE_ITEM_NOT_SELLABLE"),
        });
        return;
      }
      const sameItem = row.item_id != null && String(row.item_id) === String(item.id);
      const committed = lastAppliedBarcodeRef.current[index];
      const incrementQuantity = sameItem && committed != null && committed === code;
      const patch = salesInvoiceLinePatchFromBarcodeLookup(row, result, code, headerWarehouseId, {
        incrementQuantity,
        rate: pricing.rate,
        priceDecimals,
      });
      if (patch) {
        onPatchLine(index, patch);
        lastAppliedBarcodeRef.current[index] = code;
        // Scale label notes (label price differs from the item price, best-before passed…).
        const scaleWarnings = Array.isArray(result?.scale?.warnings) ? result.scale.warnings : [];
        for (const warning of scaleWarnings) {
          notification.warning({
            title: tScale("lineScaleTag"),
            description: tScale(`warning_${warning.code}`, warning.params ?? {}),
          });
        }
        const recent = mapSalesInvoiceItemOption(item);
        if (recent) rememberRecentSelectorOption(SALES_INVOICE_ITEM_RECENT_KIND, recent);
      }
    } catch (err) {
      notification.error({
        title: t("linesTitle"),
        description: getLocalizedApiErrorMessage(tApiErrors, err),
      });
    } finally {
      setBarcodePendingIndex(null);
    }
  };

  return (
    <section className="item-lines-panel">
      <LinesGrid
        columns={columns}
        lines={lines}
        canAddLine={!readOnly && canAddLine}
        onAddLine={onAddLine}
        addLabel={t("panelAddRow")}
        showDeleteColumn={false}
        getRowMenuItems={getRowMenuItems}
        readOnly={readOnly}
        renderRowDetail={(line, index) => {
          const row = /** @type {import("../../utils/salesInvoiceDrawerUtils").SalesInvoiceLineFormRow} */ (line);
          if (!isPersistedEntityId(row.item_id) || row.track_inventory) return null;
          return (
            <BundleComponentsField
              itemId={row.item_id}
              value={row.components}
              baseQuantity={(Number(row.quantity) || 0) * (Number(row.conversion_factor) || 1)}
              warehouseId={row.warehouse_id ?? headerWarehouseId}
              readOnly={readOnly || row.delivery_note_line_id != null}
              onChange={(components) => onPatchLine(index, { components })}
            />
          );
        }}
        renderField={(line, index, columnKey) => {
          const row = /** @type {import("../../utils/salesInvoiceDrawerUtils").SalesInvoiceLineFormRow} */ (line);
          // Lines from an order or a delivery note keep their item and unit.
          const linkedToOrder = row.sales_order_line_id != null || row.delivery_note_line_id != null;
          if (columnKey === "line_no") {
            return (
              <span className="item-lines-readonly-uom item-lines-line-no">
                <Checkbox
                  checked={visibleSelectedLineIndexes.has(index)}
                  disabled={readOnly}
                  tabIndex={-1}
                  aria-label={t("lineSelect", { n: index + 1 })}
                  onChange={(event) => toggleLineSelected(index, event.target.checked)}
                />
                <span>{index + 1}</span>
              </span>
            );
          }
          if (columnKey === "barcode") {
            if (readOnly) {
              return (
                <span className="item-lines-readonly-uom">
                  {row.barcode ? row.barcode : "\u2014"}
                </span>
              );
            }
            return (
              <SiFocusStop field="barcode" line={index}>
                <Input
                  allowClear
                  className="w-full"
                  placeholder={t("lineBarcodePlaceholder")}
                  value={row.barcode ?? ""}
                  disabled={readOnly || linkedToOrder}
                  onChange={(event) => {
                    onPatchLine(index, { barcode: event.target.value });
                  }}
                  onBlur={(event) => restoreCommittedBarcode(index, event.currentTarget.value)}
                  suffix={
                    row.scale_label ? (
                      <Tooltip
                        title={tScale(`lineScale_${row.scale_label.value_type}`, {
                          value: Number(row.scale_label.value ?? 0),
                          unit: row.scale_label.unit ?? "",
                          price: Number(row.scale_label.embedded_price ?? 0),
                          currency: row.scale_label.embedded_currency ?? "",
                        })}
                      >
                        <DashboardOutlined className="text-[var(--ant-color-primary)]" aria-label={tScale("lineScaleTag")} />
                      </Tooltip>
                    ) : undefined
                  }
                  onPressEnter={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    const code = event.currentTarget.value;
                    if (!String(code ?? "").trim()) {
                      restoreCommittedBarcode(index, code);
                      return;
                    }
                    void handleLineBarcodeSearch(index, code, row);
                  }}
                />
              </SiFocusStop>
            );
          }
          if (columnKey === "item") {
            const selectedOption = resolvedItemOptions.find(
              (item) => row.item_id != null && String(item.value) === String(row.item_id),
            );
            return (
              <SiFocusStop field="item" line={index}>
                <ServerSearchSelect
                  className="w-full"
                  placeholder={t("lineItemPlaceholder")}
                  value={row.item_id != null ? String(row.item_id) : undefined}
                  disabled={readOnly || linkedToOrder}
                  fetchPage={fetchSalesInvoiceItemSelectorPage}
                  queryKey={ITEMS_LIST_QUERY_KEY}
                  queryParams={SALES_INVOICE_ITEM_SELECTOR_PARAMS}
                  recentKind={SALES_INVOICE_ITEM_RECENT_KIND}
                  seedOptions={selectedOption ? [selectedOption] : []}
                  recentLabel={t("selectorRecent")}
                  clearRecentLabel={t("selectorClearRecent")}
                  resultsLabel={t("selectorResults")}
                  loadMoreLabel={t("selectorLoadMore")}
                  emptyLabel={t("selectorEmpty")}
                  typeToSearchLabel={t("selectorTypeToSearch")}
                  getPopupContainer={drawerSelectGetPopup}
                  onChange={(value, option) => {
                    const picked =
                      option && typeof option === "object"
                        ? option
                        : resolvedItemOptions.find((item) => String(item.value) === String(value));
                    clearCommittedBarcode(index);
                    onPatchLine(
                      index,
                      salesInvoiceLinePatchFromItemPick(
                        value == null || value === "" ? null : picked,
                        headerWarehouseId,
                      ),
                    );
                  }}
                />
              </SiFocusStop>
            );
          }
          if (columnKey === "uom") {
            return (
              <SiFocusStop field="uom" line={index}>
                <SalesInvoiceLineUomField
                  itemId={row.item_id}
                  value={row.item_uom_id}
                  catalogReloadKey={row.catalogReloadKey ?? 0}
                  readOnly={readOnly || linkedToOrder}
                  t={t}
                  onCatalogDefaults={(option) => {
                    /** @type {Partial<import("../../utils/salesInvoiceDrawerUtils").SalesInvoiceLineFormRow>} */
                    const patch = {};
                    if (
                      (row.item_uom_id == null || row.item_uom_id === SI_BASE_UOM) &&
                      option?.value != null
                    ) {
                      patch.item_uom_id = /** @type {number} */ (option.value);
                      if (option.conversion_factor != null) {
                        patch.conversion_factor = option.conversion_factor;
                      }
                      if (typeof option.barcode === "string") {
                        patch.barcode = option.barcode;
                      }
                    } else if (!row.barcode && typeof option?.barcode === "string" && option.barcode) {
                      patch.barcode = option.barcode;
                    }
                    if (row.unit_price == null && option?.selling_price != null) {
                      Object.assign(patch, catalogPrice(option.selling_price));
                    }
                    if (Object.keys(patch).length > 0) onPatchLine(index, patch);
                    const nextBarcode = typeof patch.barcode === "string" ? patch.barcode.trim() : "";
                    if (nextBarcode) lastAppliedBarcodeRef.current[index] = nextBarcode;
                  }}
                  onCatalogReprice={(option) => {
                    onPatchLine(index, {
                      ...catalogPrice(option?.selling_price),
                      discount_percent: 0,
                      tax_rate: undefined,
                      line_total: undefined,
                    });
                  }}
                  onChange={(value, option) => {
                    const nextBarcode = typeof option?.barcode === "string" ? option.barcode : "";
                    if (nextBarcode.trim()) {
                      lastAppliedBarcodeRef.current[index] = nextBarcode.trim();
                    } else {
                      clearCommittedBarcode(index);
                    }
                    onPatchLine(index, {
                      item_uom_id: value,
                      conversion_factor: option?.conversion_factor ?? 1,
                      ...(option?.selling_price != null ? catalogPrice(option.selling_price) : {}),
                      barcode: nextBarcode,
                    });
                  }}
                />
              </SiFocusStop>
            );
          }
          if (columnKey === "conversion") {
            return (
              <span className="item-lines-readonly-uom">
                {row.conversion_factor != null
                  ? formatTenantNumber(row.conversion_factor, { decimals: 6, trimTrailingZeros: true })
                  : "1"}
              </span>
            );
          }
          if (columnKey === "warehouse") {
            return (
              <SiFocusStop field="warehouse" line={index}>
                <SalesInvoiceLineWarehouseField
                  itemId={row.item_id}
                  warehouseId={row.warehouse_id}
                  value={row.warehouse_id}
                  trackInventory={row.track_inventory}
                  headerWarehouseId={headerWarehouseId}
                  warehouseOptions={warehouseOptions}
                  readOnly={readOnly}
                  t={t}
                  onChange={(value) => onPatchLine(index, { warehouse_id: value, lot_id: undefined, serial_numbers: [], components: [] })}
                />
              </SiFocusStop>
            );
          }
          if (columnKey === "serials") {
            if (!row.track_serials) return "—";
            const fromDelivery = row.delivery_note_line_id != null;
            return (
              <SerialNumbersField
                mode="out"
                value={row.serial_numbers}
                quantity={(Number(row.quantity) || 0) * (Number(row.conversion_factor) || 1)}
                itemId={row.item_id}
                itemName={row.item_label}
                warehouseId={row.warehouse_id}
                readOnly={readOnly || fromDelivery}
                onChange={(serials) => onPatchLine(index, { serial_numbers: serials })}
              />
            );
          }
          if (columnKey === "lot") {
            const lotField = (
              <SalesInvoiceLineLotField
                itemId={row.item_id}
                warehouseId={row.warehouse_id}
                value={row.lot_id ?? undefined}
                trackLots={row.track_lots}
                readOnly={readOnly}
                t={t}
                onChange={(value) => onPatchLine(index, { lot_id: value ?? null })}
              />
            );
            if (!row.track_lots || readOnly) return lotField;
            return (
              <SiFocusStop field="lot" line={index}>
                {lotField}
              </SiFocusStop>
            );
          }
          if (columnKey === "unit_price") {
            return (
              <SiFocusStop field="unit_price" line={index}>
                <LinePriceInput
                  line={row}
                  pricing={pricing}
                  placeholder={t("lineUnitPricePlaceholder")}
                  // Fixed-price items keep the normal price; open-price items are typed.
                  disabled={readOnly || (row.allow_price_change === false && row.open_price !== true)}
                  t={t}
                  onChange={(value) => onPatchLine(index, manualLinePrice(value, pricing.rate))}
                />
              </SiFocusStop>
            );
          }
          if (columnKey === "discount_percent") {
            return (
              <SiFocusStop field="discount" line={index}>
                <TenantNumberInput
                  kind="quantity"
                  className="w-full"
                  min={0}
                  max={100}
                  placeholder="0"
                  value={row.discount_percent}
                  disabled={readOnly || row.allow_discount === false}
                  onChange={(value) => onPatchLine(index, { discount_percent: value ?? 0 })}
                />
              </SiFocusStop>
            );
          }
          if (columnKey === "tax_rate") {
            const option = resolvedItemOptions.find(
              (item) => row.item_id != null && String(item.value) === String(row.item_id),
            );
            const taxRate = readOnly
              ? row.tax_rate != null
                ? Number(row.tax_rate)
                : null
              : previewLineTaxRate({
                  row,
                  itemOption: option,
                  taxEnabled: taxContext.taxEnabled,
                  customerExempt: taxContext.customerExempt,
                });
            return (
              <span className="item-lines-readonly-uom">
                {taxRate != null
                  ? `${formatTenantNumber(taxRate, { decimals: 4, trimTrailingZeros: true })}%`
                  : "\u2014"}
              </span>
            );
          }
          if (columnKey === "line_total") {
            const option = resolvedItemOptions.find(
              (item) => row.item_id != null && String(item.value) === String(row.item_id),
            );
            const taxRate = readOnly
              ? row.tax_rate != null
                ? Number(row.tax_rate)
                : null
              : previewLineTaxRate({
                  row,
                  itemOption: option,
                  taxEnabled: taxContext.taxEnabled,
                  customerExempt: taxContext.customerExempt,
                });
            const live = !readOnly
              ? previewLineAmounts({
                  row,
                  taxRate,
                  pricesIncludeTax: taxContext.pricesIncludeTax,
                  settings: taxContext.settings,
                })
              : null;
            const lineTotal = readOnly ? row.line_total : live?.line_total;
            return (
              <span className="item-lines-readonly-uom">
                {lineTotal != null ? formatTenantMoneyWithSymbol(lineTotal, pricing.symbol) || "\u2014" : "\u2014"}
              </span>
            );
          }
          return (
            <SiFocusStop field="quantity" line={index}>
              <TenantNumberInput
                kind="quantity"
                className="w-full"
                min={0.000001}
                max={row.order_remaining_quantity != null ? Number(row.order_remaining_quantity) : undefined}
                placeholder={t("lineQtyPlaceholder")}
                value={row.quantity}
                disabled={readOnly}
                onChange={(value) => onPatchLine(index, { quantity: value ?? undefined })}
              />
            </SiFocusStop>
          );
        }}
      />
      {rateBanner}
    </section>
  );
}
