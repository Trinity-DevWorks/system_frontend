"use client";

import { fetchItemInvoiceLineSetup } from "@/features/items/index";
import { fetchStockLots } from "@/features/stock/api/stock.api";
import SerialNumbersField from "@/features/stock/components/SerialNumbersField";
import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";
import { formatTenantNumber } from "@/lib/tenant-format";
import TenantNumberInput from "@/shared/components/inputs/TenantNumberInput";
import { drawerSelectGetPopup } from "@/shared/components/resource-drawer/drawerFormUtils";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Button, Select } from "antd";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { setupComponents } from "../utils/bundleComponents";
import { toId } from "@/shared/utils/id";

/** @typedef {import("../utils/bundleComponents").BundleComponentRow} BundleComponentRow */
/** @typedef {import("../utils/bundleComponents").BundleComponentSetup} BundleComponentSetup */

/**
 * Lots of one component: in stock in the line's warehouse (sale), or the ones that were sold (return).
 *
 * @param {{ itemId: string; warehouseId: unknown; sold?: BundleComponentRow[]; current: BundleComponentRow; taken: number[]; readOnly: boolean; placeholder: string; onChange: (lot: { id: number; number: string } | null) => void }} props
 */
function LotSelect({ itemId, warehouseId, sold, current, taken, readOnly, placeholder, onChange }) {
  const query = useQuery({
    queryKey: ["tenant", "stock", "lots", itemId, String(warehouseId ?? "")],
    queryFn: () => fetchStockLots(itemId, /** @type {any} */ (warehouseId)),
    enabled: !sold && !readOnly && warehouseId != null,
    staleTime: QUERY_STALE_TIME.default,
  });
  const options = useMemo(() => {
    const rows = sold
      ? sold.filter((r) => r.lot_id != null).map((r) => ({ value: toId(r.lot_id), label: String(r.lot_number ?? r.lot_id), number: String(r.lot_number ?? "") }))
      : (query.data ?? []).map((lot) => ({
          value: toId(lot.id),
          label: [lot.lot_number, lot.expiry_date].filter(Boolean).join(" · "),
          number: String(lot.lot_number ?? ""),
        }));
    if (current.lot_id != null && !rows.some((r) => r.value === toId(current.lot_id))) {
      rows.unshift({ value: toId(current.lot_id), label: String(current.lot_number ?? current.lot_id), number: String(current.lot_number ?? "") });
    }
    return rows.filter((r) => r.value === toId(current.lot_id) || !taken.includes(r.value));
  }, [sold, query.data, current.lot_id, current.lot_number, taken]);

  return (
    <Select
      allowClear
      showSearch={{ optionFilterProp: "label" }}
      size="small"
      className="w-48"
      status={current.lot_id == null && !readOnly ? "error" : undefined}
      placeholder={placeholder}
      aria-label={placeholder}
      value={current.lot_id ?? undefined}
      options={options}
      loading={query.isFetching}
      disabled={readOnly}
      getPopupContainer={drawerSelectGetPopup}
      onChange={(value, option) => onChange(value == null ? null : { id: Number(value), number: /** @type {any} */ (option)?.number ?? "" })}
    />
  );
}

/**
 * The lots and serials of a bundle's components, on their own strip under the line. Renders nothing for items that
 * are not bundles, or whose components have no lots or serials.
 *
 * @param {{
 *   itemId?: string | null;
 *   value?: BundleComponentRow[] | null;
 *   baseQuantity: number;
 *   warehouseId?: unknown;
 *   readOnly?: boolean;
 *   setup?: BundleComponentSetup[];
 *   sold?: BundleComponentRow[];
 *   onChange?: (rows: BundleComponentRow[]) => void;
 * }} props `setup` skips loading the item; `sold` switches to a return (choose from what was sold).
 */
export default function BundleComponentsField({ itemId, value, baseQuantity, warehouseId, readOnly = false, setup, sold, onChange }) {
  const t = useTranslations("BundleComponents");
  const rows = Array.isArray(value) ? value : [];
  const query = useQuery({
    queryKey: ["tenant", "items", String(itemId ?? ""), "invoice-line-setup"],
    queryFn: () => fetchItemInvoiceLineSetup(/** @type {string} */ (itemId)),
    enabled: !setup && !readOnly && itemId != null && itemId !== "",
    staleTime: QUERY_STALE_TIME.default,
  });

  /** @type {BundleComponentSetup[]} */
  const components = setup ?? (readOnly ? setupComponents(rows) : Array.isArray(query.data?.bundle_components) ? query.data.bundle_components : []);
  if (components.length === 0) return null;

  const replace = (/** @type {string} */ id, /** @type {BundleComponentRow[]} */ next) =>
    onChange?.([...rows.filter((r) => String(r.item_id) !== String(id)), ...next]);

  return (
    <div className="flex flex-col gap-1.5 py-1 ps-14">
      {components.map((component) => {
        const id = String(component.item_id);
        const needed = Math.round(Number(component.quantity) * (Number(baseQuantity) || 0) * 1e6) / 1e6;
        const blank = { item_id: id, name: component.name, lot_id: null, lot_number: null, quantity: needed, serial_numbers: [] };
        const own = rows.filter((r) => String(r.item_id) === id);
        const shown = own.length > 0 ? own : [blank];
        const soldRows = sold?.filter((r) => String(r.item_id) === id);
        const patch = (/** @type {number} */ index, /** @type {Partial<BundleComponentRow>} */ partial) =>
          replace(id, shown.map((r, i) => (i === index ? { ...r, ...partial } : r)));

        return (
          <div key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="min-w-40 text-xs text-[var(--ant-color-text-secondary)]">
              {component.name} × {formatTenantNumber(readOnly && own.length > 0 && !setup ? own.reduce((s, r) => s + Number(r.quantity || 0), 0) : needed, { decimals: 6, trimTrailingZeros: true })}
            </span>
            {shown.map((row, index) => {
              const quantity = shown.length === 1 && !(readOnly && !setup) ? needed : Number(row.quantity) || 0;
              const choices = soldRows
                ? soldRows.filter((s) => !component.track_lots || toId(s.lot_id) === toId(row.lot_id)).flatMap((s) => s.serial_numbers ?? [])
                : undefined;
              return (
                <span key={row.lot_id ?? `new-${index}`} className="inline-flex items-center gap-1.5">
                  {component.track_lots ? (
                    <LotSelect
                      itemId={id}
                      warehouseId={warehouseId}
                      sold={soldRows}
                      current={row}
                      taken={shown.filter((_, i) => i !== index).map((r) => toId(r.lot_id))}
                      readOnly={readOnly}
                      placeholder={t("lot")}
                      onChange={(lot) => patch(index, { lot_id: lot?.id ?? null, lot_number: lot?.number ?? null, serial_numbers: [] })}
                    />
                  ) : null}
                  {component.track_lots && shown.length > 1 ? (
                    <TenantNumberInput
                      kind="quantity"
                      size="small"
                      className="!w-20"
                      min={0}
                      aria-label={t("quantity")}
                      disabled={readOnly}
                      value={row.quantity}
                      onChange={(next) => patch(index, { quantity: next ?? 0 })}
                    />
                  ) : null}
                  {component.track_serials ? (
                    <SerialNumbersField
                      mode={soldRows ? "pick" : "out"}
                      value={row.serial_numbers}
                      choices={choices}
                      quantity={quantity}
                      itemId={id}
                      itemName={component.name}
                      warehouseId={/** @type {any} */ (warehouseId)}
                      readOnly={readOnly}
                      onChange={(serials) => patch(index, { serial_numbers: serials })}
                    />
                  ) : null}
                  {component.track_lots && shown.length > 1 && !readOnly ? (
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label={t("removeLot")}
                      onClick={() => replace(id, shown.filter((_, i) => i !== index))}
                    />
                  ) : null}
                </span>
              );
            })}
            {component.track_lots && !readOnly && shown.every((r) => r.lot_id != null) && needed > 1 ? (
              <Button
                type="link"
                size="small"
                icon={<PlusOutlined />}
                onClick={() => {
                  const used = shown.length === 1 ? Math.max(0, needed - 1) : shown.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
                  const kept = shown.length === 1 ? [{ ...shown[0], quantity: used }] : shown;
                  replace(id, [...kept, { ...blank, quantity: Math.max(0, needed - used) }]);
                }}
              >
                {t("addLot")}
              </Button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
