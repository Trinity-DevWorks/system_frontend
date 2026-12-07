import { centralRequest } from "@/lib/axios";

export const PLATFORM_MAINTENANCE_QUERY_KEY = /** @type {const} */ (["central", "platform-maintenance"]);

/** @returns {Promise<Record<string, any>>} saved settings + `state` (off | scheduled | active | ended) */
export function fetchPlatformMaintenance() {
  return centralRequest("GET", "platform-maintenance");
}

/** @param {Record<string, unknown>} values */
export function updatePlatformMaintenance(values) {
  return centralRequest("PUT", "platform-maintenance", values);
}
