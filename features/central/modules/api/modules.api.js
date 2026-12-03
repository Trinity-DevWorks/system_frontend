import { centralRequest } from "@/lib/axios";

/**
 * Module catalog with per-module `tenants_count`.
 * @returns {Promise<Record<string, unknown>[]>}
 */
export async function fetchCentralModules() {
  const data = await centralRequest("GET", "modules");
  return Array.isArray(data) ? data : [];
}

/**
 * Set a module's prices (added to the plan price for tenants that choose it).
 *
 * @param {string} code
 * @param {{ monthly_price: number, yearly_price: number, currency: string }} body
 */
export function updateCentralModulePrice(code, body) {
  return centralRequest("PUT", `modules/${encodeURIComponent(code)}`, body);
}
