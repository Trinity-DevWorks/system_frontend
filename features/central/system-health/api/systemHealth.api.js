import { centralRequest } from "@/lib/axios";

/** @returns {Promise<{ status: string, checked_at: string, checks: Array<{ key: string, status: string, details: Record<string, any> }> }>} */
export function fetchSystemHealth() {
  return centralRequest("GET", "system-health");
}

/**
 * @param {{ page: number, per_page: number }} params
 * @returns {Promise<{ rows: Record<string, any>[], total: number }>}
 */
export function fetchFailedJobs(params) {
  return centralRequest("GET", `system-health/failed-jobs?page=${params.page}&per_page=${params.per_page}`);
}

/** @param {string} id */
export function retryFailedJob(id) {
  return centralRequest("POST", `system-health/failed-jobs/${encodeURIComponent(id)}/retry`);
}

/** @param {string} id */
export function deleteFailedJob(id) {
  return centralRequest("DELETE", `system-health/failed-jobs/${encodeURIComponent(id)}`);
}

/** @returns {Promise<{ count: number }>} */
export function retryAllFailedJobs() {
  return centralRequest("POST", "system-health/failed-jobs/retry-all");
}

/** @returns {Promise<{ count: number }>} */
export function deleteAllFailedJobs() {
  return centralRequest("DELETE", "system-health/failed-jobs");
}
