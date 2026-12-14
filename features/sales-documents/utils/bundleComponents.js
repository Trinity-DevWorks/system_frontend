import { toId } from "@/shared/utils/id";
/*
 * Lots and serials picked for a bundle's components (one row per component lot).
 */

/**
 * @typedef {{ item_id: string; name?: string; lot_id: number | null; lot_number?: string | null; quantity: number | string; serial_numbers: string[] }} BundleComponentRow
 * @typedef {{ item_id: string; name: string; quantity: number | string; track_lots: boolean; track_serials: boolean }} BundleComponentSetup
 */

/**
 * Saved rows as form values.
 * @param {unknown} components
 * @returns {BundleComponentRow[]}
 */
export function bundleComponentsFromApi(components) {
  return (Array.isArray(components) ? components : []).map((c) => ({
    item_id: String(c.item_id),
    name: c.name ?? "",
    lot_id: c.lot_id != null ? toId(c.lot_id) : null,
    lot_number: c.lot_number ?? null,
    quantity: Number(c.quantity) || 0,
    serial_numbers: Array.isArray(c.serial_numbers) ? c.serial_numbers.map(String) : [],
  }));
}

/**
 * Rows worth sending: something was picked on them.
 * @param {BundleComponentRow[] | null | undefined} rows
 */
export function bundleComponentsPayload(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter((r) => r.lot_id != null || (r.serial_numbers ?? []).length > 0)
    .map((r) => ({
      item_id: r.item_id,
      lot_id: r.lot_id,
      quantity: Number(r.quantity) || 0,
      serial_numbers: r.serial_numbers ?? [],
    }));
}

/**
 * What to show for a saved, read-only line (the item itself is not loaded).
 * @param {BundleComponentRow[]} rows
 * @returns {BundleComponentSetup[]}
 */
export function setupComponents(rows) {
  /** @type {Map<string, BundleComponentSetup>} */
  const out = new Map();
  for (const r of rows) {
    const prev = out.get(r.item_id);
    out.set(r.item_id, {
      item_id: r.item_id,
      name: r.name ?? "",
      quantity: 0,
      track_lots: Boolean(prev?.track_lots) || r.lot_id != null,
      track_serials: Boolean(prev?.track_serials) || (r.serial_numbers ?? []).length > 0,
    });
  }
  return [...out.values()];
}
