/** Central System health page (`GET system-health`). */
export const CENTRAL_SYSTEM_HEALTH_QUERY_KEY = /** @type {const} */ (["central", "system-health"]);

/** Failed background jobs list. @param {number} page */
export function centralFailedJobsQueryKey(page) {
  return ["central", "system-health", "failed-jobs", page];
}

/** Email alert settings (`GET system-health/alerts`). */
export const CENTRAL_HEALTH_ALERTS_QUERY_KEY = /** @type {const} */ (["central", "system-health", "alerts"]);
