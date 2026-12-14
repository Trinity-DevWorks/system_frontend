/**
 * Record ids are UUID strings (offline sync needs ids that never clash between servers).
 * toId: any id-like value → string, or null when empty.
 * isId: true for a usable id.
 */
export function toId(value) {
  if (value === null || value === undefined || value === "") return null;
  return String(value);
}

export function isId(value) {
  return (typeof value === "string" && value !== "") || (typeof value === "number" && Number.isFinite(value));
}
