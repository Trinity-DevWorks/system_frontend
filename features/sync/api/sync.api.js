import { tenantRequest } from "@/lib/axios";

/** Offline mode: this server's sync state (shop: last time it reached the cloud; cloud: shop additions waiting). */
export const SYNC_STATUS_QUERY_KEY = /** @type {const} */ (["tenant", "sync-status"]);
export const SHOP_ADDITIONS_QUERY_KEY = /** @type {const} */ (["tenant", "sync-review"]);

/**
 * @typedef {{ role: "hub" | "branch" | "off", last_sync_at: string | null, last_error: string | null,
 *   offline: boolean, pending_review: number }} SyncStatus
 */

/** @returns {Promise<SyncStatus>} */
export async function fetchSyncStatus() {
  const data = await tenantRequest("GET", "sync-status");
  return data && typeof data === "object" ? data : { role: "off", last_sync_at: null, last_error: null, offline: false, pending_review: 0 };
}

/**
 * Rows shops added while offline, waiting for head office (cloud only).
 * @typedef {{ type: string, id: string, code: string | null, name: string | null, branch_id: string | null,
 *   branch_name: string | null, created_at: string | null,
 *   possible_duplicate: { id: string, code: string | null, name: string | null } | null }} ShopAddition
 * @returns {Promise<ShopAddition[]>}
 */
export async function fetchShopAdditions() {
  const data = await tenantRequest("GET", "sync-review");
  return Array.isArray(data) ? data : [];
}

/**
 * @param {{ type: string, id: string }} row
 */
export async function approveShopAddition({ type, id }) {
  return tenantRequest("POST", `sync-review/${encodeURIComponent(type)}/${encodeURIComponent(id)}/approve`);
}

/**
 * Merge a shop's double into the head-office row: everything using it moves to `into`.
 *
 * @param {{ type: string, id: string, into: string }} row
 */
export async function mergeShopAddition({ type, id, into }) {
  return tenantRequest("POST", `sync-review/${encodeURIComponent(type)}/${encodeURIComponent(id)}/merge`, { into });
}

export const SHOP_SERVERS_QUERY_KEY = /** @type {const} */ (["tenant", "sync-nodes"]);

/**
 * The company's shop PCs and whether their live link to the cloud is up (cloud only).
 * @typedef {{ id: string, name: string, branch_id: string, branch_name: string | null,
 *   status: "online" | "offline" | "retired", link_seen_at: string | null, last_sync_at: string | null,
 *   synced_through: string | null, app_version: string | null, connected_at: string | null,
 *   retired_at: string | null }} ShopServer
 * @returns {Promise<ShopServer[]>}
 */
export async function fetchShopServers() {
  const data = await tenantRequest("GET", "sync-nodes");
  return Array.isArray(data) ? data : [];
}
