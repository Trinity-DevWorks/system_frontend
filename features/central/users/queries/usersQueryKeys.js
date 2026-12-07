/**
 * Central user cache keys.
 *
 * The list key is shared by the paginated table and the `?section=names` lookup,
 * so entries under it hold either a `{ rows, total }` page or a bare array.
 * Read and write them through `@/lib/tables/tenantListCache`, never directly.
 */

export const CENTRAL_USERS_LIST_QUERY_KEY = /** @type {const} */ (["central", "users"]);

/** @param {number | string} id */
export function centralUserDetailQueryKey(id) {
  return [...CENTRAL_USERS_LIST_QUERY_KEY, id];
}

/** Active sessions of one central user (Users drawer). Kept outside the list key on purpose. @param {number | string} id */
export function centralUserSessionsQueryKey(id) {
  return ["central", "user-sessions", id];
}

/** Active sessions of the signed-in central user (Profile). */
export const CENTRAL_MY_SESSIONS_QUERY_KEY = /** @type {const} */ (["central", "auth-sessions"]);
