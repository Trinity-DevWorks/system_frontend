import { centralRequest } from "@/lib/axios";
import { fetchPaginatedResource } from "@/lib/tables/paginatedList";

export const CENTRAL_ANNOUNCEMENTS_QUERY_KEY = /** @type {const} */ (["central", "announcements"]);

/** @param {string | number} id */
export const centralAnnouncementStatsQueryKey = (id) => /** @type {const} */ (["central", "announcements", String(id), "stats"]);

/** @param {Record<string, string | number | undefined>} [params] page, per_page, search, status */
export function fetchCentralAnnouncements(params = {}) {
  return fetchPaginatedResource("announcements", params, centralRequest);
}

/** @param {Record<string, unknown>} body */
export function createCentralAnnouncement(body) {
  return centralRequest("POST", "announcements", body);
}

/**
 * @param {number | string} id
 * @param {Record<string, unknown>} body
 */
export function updateCentralAnnouncement(id, body) {
  return centralRequest("PUT", `announcements/${id}`, body);
}

/**
 * @param {number | string} id
 * @param {boolean} isPublished
 */
export function publishCentralAnnouncement(id, isPublished) {
  return centralRequest("POST", `announcements/${id}/publish`, { is_published: isPublished });
}

/** @param {number | string} id */
export function deleteCentralAnnouncement(id) {
  return centralRequest("DELETE", `announcements/${id}`);
}

/** @param {number | string} id */
export function fetchCentralAnnouncementStats(id) {
  return centralRequest("GET", `announcements/${id}/stats`);
}
