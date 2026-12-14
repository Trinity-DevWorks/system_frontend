/**
 * Stock transfer drawer — defaults, line validation, dirty checks, API payloads.
 */

import { normalizeEntityId } from "@/lib/entityId";
import { toId } from "@/shared/utils/id";

/** Select value when the line uses the item's base UOM (API omits item_uom_id). */
export const STOCK_TRANSFER_BASE_UOM = "__stock_transfer_base_uom__";

/**
 * @typedef {{
 *   id?: number;
 *   item_id?: string;
 *   quantity?: number;
 *   received_quantity?: number;
 *   open_quantity?: number;
 *   returned_quantity?: number;
 *   written_off_quantity?: number;
 *   item_uom_id?: number | string;
 *   lot_id?: number;
 *   track_lots?: boolean;
 *   track_serials?: boolean;
 *   serial_numbers?: string[];
 *   notes?: string;
 * }} TransferLineFormRow
 */

export function getStockTransferDefaults() {
  return {
    from_warehouse_id: undefined,
    to_warehouse_id: undefined,
    notes: "",
  };
}

/**
 * @returns {TransferLineFormRow}
 */
export function getEmptyTransferLine() {
  return {
    item_id: undefined,
    quantity: undefined,
    item_uom_id: STOCK_TRANSFER_BASE_UOM,
    lot_id: undefined,
    track_lots: false,
    track_serials: false,
    serial_numbers: [],
    notes: "",
  };
}

/**
 * @param {Record<string, unknown>} record
 */
export function mapTransferRecordToForm(record) {
  return {
    from_warehouse_id: record.from_warehouse_id,
    to_warehouse_id: record.to_warehouse_id,
    notes: record.notes ?? "",
  };
}

/**
 * @param {Array<Record<string, unknown>> | undefined | null} lines
 * @returns {TransferLineFormRow[]}
 */
export function mapTransferLinesFromApi(lines) {
  return (lines ?? []).map((line) => ({
    id: line.id != null ? toId(line.id) : undefined,
    item_id: normalizeEntityId(line.item_id) ?? undefined,
    quantity: line.quantity != null ? Number(line.quantity) : undefined,
    received_quantity: line.received_quantity != null ? Number(line.received_quantity) : undefined,
    open_quantity: line.open_quantity != null ? Number(line.open_quantity) : undefined,
    returned_quantity: line.returned_quantity != null ? Number(line.returned_quantity) : undefined,
    written_off_quantity: line.written_off_quantity != null ? Number(line.written_off_quantity) : undefined,
    item_uom_id: line.item_uom_id != null ? toId(line.item_uom_id) : STOCK_TRANSFER_BASE_UOM,
    lot_id: line.lot_id != null ? toId(line.lot_id) : undefined,
    track_lots: Boolean(line.item?.track_lots || line.lot_id != null),
    track_serials: Boolean(line.item?.track_serials),
    serial_numbers: Array.isArray(line.serial_numbers) ? line.serial_numbers.map(String) : [],
    notes: typeof line.notes === "string" ? line.notes : "",
  }));
}

/**
 * @param {{ item_id: string; lot_id?: number }} a
 * @param {{ item_id: string; lot_id?: number }} b
 */
function compareTransferLineKeys(a, b) {
  const itemCmp = a.item_id.localeCompare(b.item_id);
  if (itemCmp !== 0) return itemCmp;
  return String(a.lot_id ?? "").localeCompare(String(b.lot_id ?? ""));
}

export function getValidTransferLines(lines) {
  return lines
    .filter(
      (line) => isTransferLineComplete(line),
    )
    .map((line) => {
      /** @type {{ item_id: string; quantity: number; item_uom_id?: number; lot_id?: number; serial_numbers?: string[]; notes?: string }} */
      const row = {
        item_id: String(line.item_id),
        quantity: Number(line.quantity),
      };
      if (line.lot_id != null && line.lot_id !== "") {
        row.lot_id = toId(line.lot_id);
      }
      if (line.track_serials) {
        row.serial_numbers = Array.isArray(line.serial_numbers) ? line.serial_numbers : [];
      }
      if (
        line.item_uom_id != null &&
        line.item_uom_id !== STOCK_TRANSFER_BASE_UOM
      ) {
        row.item_uom_id = toId(line.item_uom_id);
      }
      const notes = typeof line.notes === "string" ? line.notes.trim() : "";
      if (notes) row.notes = notes;
      return row;
    });
}

/**
 * @param {TransferLineFormRow} line
 */
export function isTransferLineComplete(line) {
  if (line.item_id == null || line.item_id === "" || line.quantity == null || Number(line.quantity) <= 0) {
    return false;
  }
  if (line.track_lots && (line.lot_id == null || line.lot_id === "")) {
    return false;
  }
  return true;
}

/**
 * @param {TransferLineFormRow[]} lines
 */
export function canAddTransferLine(lines) {
  return lines.length === 0 || lines.every(isTransferLineComplete);
}

/**
 * @param {TransferLineFormRow[]} current
 * @param {TransferLineFormRow[]} initial
 */
function serializeTransferLines(current, initial) {
  return JSON.stringify({
    current: getValidTransferLines(current).sort(compareTransferLineKeys),
    initial: getValidTransferLines(initial).sort(compareTransferLineKeys),
  });
}

/**
 * @param {TransferLineFormRow[]} current
 * @param {TransferLineFormRow[]} initial
 */
export function areTransferLinesDirty(current, initial) {
  return serializeTransferLines(current, initial) !== serializeTransferLines(initial, initial);
}

/**
 * @param {import("antd").FormInstance} form
 * @param {ReturnType<typeof getStockTransferDefaults>} baseline
 */
export function isTransferHeaderDirtyVsBaseline(form, baseline) {
  const values = form.getFieldsValue(true);
  const fromId = values.from_warehouse_id ?? undefined;
  const toId = values.to_warehouse_id ?? undefined;
  const notes = String(values.notes ?? "").trim();

  if (fromId !== (baseline.from_warehouse_id ?? undefined)) return true;
  if (toId !== (baseline.to_warehouse_id ?? undefined)) return true;
  if (notes !== String(baseline.notes ?? "").trim()) return true;

  return false;
}

/**
 * @param {unknown} fromId
 * @param {unknown} toId
 */
export function transferWarehousesAreDistinct(fromId, toId) {
  if (fromId == null || toId == null) return true;
  return toId(fromId) !== toId(toId);
}

/**
 * @param {Record<string, unknown>} values
 */
export function transferHeaderRequiredFieldsValid(values) {
  const fromId = values.from_warehouse_id;
  const toId = values.to_warehouse_id;
  if (fromId == null || toId == null) return false;
  if (!transferWarehousesAreDistinct(fromId, toId)) return false;
  return true;
}

/**
 * @param {Record<string, unknown>} values
 * @param {TransferLineFormRow[]} lines
 */
export function canSaveTransferDraft(values, lines) {
  if (!transferHeaderRequiredFieldsValid(values)) return false;
  return getValidTransferLines(lines).length > 0;
}

/**
 * @param {Record<string, unknown>} values
 * @returns {Record<string, unknown>}
 */
export function transferHeaderToPayload(values) {
  return {
    from_warehouse_id: values.from_warehouse_id,
    to_warehouse_id: values.to_warehouse_id,
    notes:
      typeof values.notes === "string" && values.notes.trim()
        ? values.notes.trim()
        : null,
  };
}

/**
 * @param {Record<string, unknown>} values
 * @param {TransferLineFormRow[]} lines
 */
export function transferCreatePayload(values, lines) {
  return {
    ...transferHeaderToPayload(values),
    lines: getValidTransferLines(lines),
  };
}

/**
 * @param {Record<string, unknown> | null | undefined} record
 */
export function toTransferCacheRow(record) {
  if (!record || typeof record !== "object") return null;
  return { ...record };
}
