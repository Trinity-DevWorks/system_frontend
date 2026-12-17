import { centralApiClient, centralRequest } from "@/lib/axios";
import { fetchPaginatedResource } from "@/lib/tables/paginatedList";

export const CENTRAL_LICENCES_QUERY_KEY = /** @type {const} */ ([
  "central",
  "licences",
]);
export const CENTRAL_LICENCE_OPTIONS_QUERY_KEY = /** @type {const} */ ([
  "central",
  "licences",
  "options",
]);

/** @param {Record<string, string | number | undefined>} [params] page, per_page, search, status */
export function fetchCentralLicences(params = {}) {
  return fetchPaginatedResource("licences", params, centralRequest);
}

/** Modules (without core) and cloud companies for the "new licence" form. */
export async function fetchCentralLicenceOptions() {
  const data = await centralRequest("GET", "licences/options");
  return {
    modules: Array.isArray(data?.modules) ? data.modules : [],
    companies: Array.isArray(data?.companies) ? data.companies : [],
  };
}

/**
 * Sign a new licence file.
 * @param {{ installation_id: string, company?: string | null, modules: string[], expires_on: string, grace_days: number, notes?: string | null }} body
 */
export function issueCentralLicence(body) {
  return centralRequest("POST", "licences", body);
}

/**
 * Save the signed file to the computer.
 * @param {{ id: number | string, company: string, expires_on: string }} licence
 */
export async function downloadCentralLicence(licence) {
  const res = await centralApiClient.get(`licences/${licence.id}/download`, {
    responseType: "blob",
    timeout: 60_000,
  });
  const url = URL.createObjectURL(res.data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${String(licence.company).replace(/[^A-Za-z0-9_-]+/g, "-")}-${licence.expires_on}.lic`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
