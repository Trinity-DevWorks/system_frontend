import { tenantRequest } from "@/lib/axios";

/** Central announcements for the signed-in tenant user (banner + "What's new"). */
export const TENANT_ANNOUNCEMENTS_QUERY_KEY = /** @type {const} */ (["tenant", "announcements"]);

/**
 * @returns {Promise<{ items: Record<string, any>[], unread: number }>}
 */
export async function fetchTenantAnnouncements() {
  const data = await tenantRequest("GET", "announcements");
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    unread: Number(data?.unread ?? 0),
  };
}

/**
 * @param {number[]} ids
 * @param {"seen" | "read" | "dismissed"} action
 */
export function markTenantAnnouncements(ids, action) {
  return tenantRequest("POST", "announcements/mark", { ids, action });
}

/**
 * One field in the viewer's language, falling back to the other one.
 *
 * @param {Record<string, any> | null | undefined} item
 * @param {"title" | "body" | "link_label"} field
 * @param {string} locale
 */
export function announcementText(item, field, locale) {
  const en = String(item?.[`${field}_en`] ?? "").trim();
  const ar = String(item?.[`${field}_ar`] ?? "").trim();
  return locale === "ar" ? ar || en : en || ar;
}

/** Announcement type → antd Alert type. */
export const ANNOUNCEMENT_ALERT_TYPE = /** @type {const} */ ({
  info: "info",
  success: "success",
  warning: "warning",
  critical: "error",
});

/** Paths ("/sales") stay in the app; full links open in a new tab. */
export function isExternalAnnouncementLink(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url);
}
