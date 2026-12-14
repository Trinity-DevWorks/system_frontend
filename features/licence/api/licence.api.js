import { tenantRequest } from "@/lib/axios";

/** Local install licence state (cloud answers `not_required`). Open even while the server is locked. */
export const LICENCE_STATUS_QUERY_KEY = /** @type {const} */ (["tenant", "licence-status"]);

/**
 * @typedef {{ state: "not_required" | "ok" | "grace" | "expired" | "clock_behind" | "missing" | "invalid",
 *   message?: string, expires_on?: string | null, days_left?: number | null, company?: string | null }} LicenceStatus
 */

/** @returns {Promise<LicenceStatus>} */
export async function fetchLicenceStatus() {
  const data = await tenantRequest("GET", "licence/status");
  return data && typeof data === "object" ? data : { state: "not_required" };
}

/**
 * Upload a licence file's text (owner / company settings edit).
 * @param {string} licence
 * @returns {Promise<LicenceStatus>}
 */
export async function installLicence(licence) {
  return tenantRequest("POST", "licence/install", { licence });
}
