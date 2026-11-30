/**
 * Active sessions API. Central and tenant hosts expose the same paths, so the caller passes
 * `centralRequest` or `tenantRequest` from `@/lib/axios`.
 *
 * @typedef {{
 *   id: number;
 *   browser: string | null;
 *   os: string | null;
 *   device: "desktop" | "mobile" | "tablet";
 *   ip_address: string | null;
 *   signed_in_at: string | null;
 *   last_active_at: string | null;
 *   expires_at: string | null;
 *   is_current: boolean;
 * }} UserSession
 *
 * @typedef {(method: string, endpoint: string, data?: unknown) => Promise<unknown>} ApiRequest
 */

/** @param {unknown} data @returns {UserSession[]} */
function toSessions(data) {
  return Array.isArray(data) ? /** @type {UserSession[]} */ (data) : [];
}

/**
 * Own sessions (Profile).
 *
 * @param {ApiRequest} request
 */
export function mySessionsApi(request) {
  return {
    fetchSessions: async () => toSessions(await request("GET", "auth/sessions")),
    /** @param {number} id */
    revokeSession: async (id) => toSessions(await request("DELETE", `auth/sessions/${id}`)),
    revokeOthers: async () => toSessions(await request("POST", "auth/sessions/revoke-others")),
  };
}

/**
 * Another user's sessions (admin, Users drawer).
 *
 * @param {ApiRequest} request
 * @param {number | string} userId
 */
export function userSessionsApi(request, userId) {
  return {
    fetchSessions: async () => toSessions(await request("GET", `users/${userId}/sessions`)),
    /** @param {number} id */
    revokeSession: async (id) => toSessions(await request("DELETE", `users/${userId}/sessions/${id}`)),
    revokeAll: async () => toSessions(await request("POST", `users/${userId}/sessions/revoke-all`)),
  };
}
