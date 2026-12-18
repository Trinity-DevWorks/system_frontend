/**
 * Edit locks held by this browser tab (record-locking plan v1).
 *
 * The drawer host puts a lock here when an edit screen takes it; the tenant HTTP client then
 * sends that lock (and the version the screen has) with every write under the record's path,
 * and keeps the version current from the answers. No feature code has to pass anything.
 */

/** @type {Map<string, { token: string, version: string | null }>} API path ("brands/0193…") → lock */
const active = new Map();

/** This browser tab: the server never lets a tab's own earlier lock block it (quick reopen). */
export const TAB_ID =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const RECORD_LOCK_HEADER = "X-Record-Lock";
export const RECORD_VERSION_HEADER = "X-Record-Version";

/** @param {string} value */
function normalizePath(value) {
  return String(value ?? "")
    .replace(/^https?:\/\/[^/]+/i, "")
    .split("?")[0]
    .replace(/^\/+|\/+$/g, "");
}

/**
 * @param {string} path
 * @param {string} token
 * @param {string | null} version
 */
export function setActiveLock(path, token, version) {
  active.set(normalizePath(path), { token, version: version ?? null });
}

/**
 * @param {string} path
 * @param {string} [token] only clear when it is still this lock
 */
export function clearActiveLock(path, token) {
  const key = normalizePath(path);
  const current = active.get(key);
  if (!current) return;
  if (token && current.token !== token) return;
  active.delete(key);
}

/** @param {string} path */
export function getActiveLock(path) {
  return active.get(normalizePath(path)) ?? null;
}

/**
 * The lock that covers a request URL: the record's own path or anything under it
 * (`sales-invoices/{id}/post`, `items/{id}/barcodes/…`).
 *
 * @param {string} url
 * @returns {{ path: string, token: string, version: string | null } | null}
 */
export function lockForUrl(url) {
  const target = normalizePath(url);
  if (!target) return null;
  for (const [path, lock] of active) {
    if (target === path || target.startsWith(`${path}/`)) {
      return { path, ...lock };
    }
  }
  return null;
}

/**
 * @param {string} url
 * @param {string | null | undefined} version
 */
export function rememberVersionForUrl(url, version) {
  if (!version) return;
  const lock = lockForUrl(url);
  if (!lock) return;
  active.set(lock.path, { token: lock.token, version });
}
