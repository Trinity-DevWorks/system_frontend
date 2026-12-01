import { tenantRequest } from "@/lib/axios";

/** Polled by the tenant app; open even during maintenance. */
export const TENANT_MAINTENANCE_STATUS_QUERY_KEY = /** @type {const} */ (["tenant", "maintenance-status"]);

/**
 * @returns {Promise<{ state: "off" | "scheduled" | "active", message_en: string | null, message_ar: string | null, starts_at: string | null, ends_at: string | null }>}
 */
export async function fetchTenantMaintenanceStatus() {
  const data = await tenantRequest("GET", "maintenance-status");
  return data && typeof data === "object" ? data : { state: "off", message_en: null, message_ar: null, starts_at: null, ends_at: null };
}

/**
 * The message in the viewer's language, falling back to the other one.
 *
 * @param {{ message_en?: string | null, message_ar?: string | null } | undefined} status
 * @param {string} locale
 */
export function maintenanceMessage(status, locale) {
  const en = status?.message_en?.trim() || "";
  const ar = status?.message_ar?.trim() || "";
  return locale === "ar" ? ar || en : en || ar;
}
