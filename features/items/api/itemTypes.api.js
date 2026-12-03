import { tenantRequest } from "@/lib/axios";

/**
 * Read-only catalog of system item types (seeded per tenant).
 * @returns {Promise<unknown[]>}
 */
export async function fetchItemTypes() {
  const data = await tenantRequest("GET", "item-types");
  return Array.isArray(data) ? data : [];
}

/**
 * System types are stored with raw names ("inventory"), so they are labelled from i18n by code.
 *
 * @param {unknown} row
 * @param {((key: string) => string) & { has?: (key: string) => boolean }} [t] Items translator
 */
export function getItemTypeLabel(row, t) {
  if (!row || typeof row !== "object") return "";
  const r = /** @type {{ name?: string; code?: string; is_system?: boolean }} */ (row);
  const key = `itemType_${String(r.code ?? "").toUpperCase()}`;
  if (r.is_system !== false && t?.has?.(key)) return t(key);
  return String(r.name ?? r.code ?? "").trim();
}
