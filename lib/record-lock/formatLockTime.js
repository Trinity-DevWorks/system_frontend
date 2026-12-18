import dayjs from "@/lib/dayjs";

/**
 * "10:42" today, "17 Dec 10:42" on another day.
 *
 * @param {string | null | undefined} value
 */
export function formatDateTime(value) {
  if (!value) return "";
  // Postgres sends "2026-12-18 10:42:01.123+00": make it ISO ("…T…+00:00").
  const iso = String(value).replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
  const d = dayjs(iso);
  if (!d.isValid()) return "";
  return d.isSame(dayjs(), "day") ? d.format("HH:mm") : d.format("D MMM HH:mm");
}
