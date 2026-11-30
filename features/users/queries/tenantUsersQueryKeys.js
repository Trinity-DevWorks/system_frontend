/**
 * User cache keys.
 *
 * The list key is shared by the paginated table and the `?section=names` lookup,
 * so entries under it hold either a `{ rows, total }` page or a bare array.
 * Read and write them through `@/lib/tables/tenantListCache`, never directly.
 */

export const USERS_LIST_QUERY_KEY = /** @type {const} */ (["tenant", "users"]);

/** @param {number | string} id */
export function userDetailQueryKey(id) {
  return [...USERS_LIST_QUERY_KEY, id];
}

/** Active sessions of one user (Users drawer). Kept outside the list key on purpose. @param {number | string} id */
export function userSessionsQueryKey(id) {
  return ["tenant", "user-sessions", id];
}

/** Active sessions of the signed-in user (Profile). */
export const MY_SESSIONS_QUERY_KEY = /** @type {const} */ (["tenant", "auth-sessions"]);
