/**
 * Active branch cookie for tenant API scoping (X-Branch-Id).
 */
import Cookies from "js-cookie";
import { isId, toId } from "@/shared/utils/id";

export const ACTIVE_BRANCH_COOKIE_KEY =
  process.env.NEXT_PUBLIC_ACTIVE_BRANCH_KEY || "tenant_active_branch_id";

export const BRANCH_CONTEXT_QUERY_KEY = /** @type {const} */ (["tenant", "branch-context"]);

/**
 * `secure` follows the page's real scheme: on for https, off for plain http (a shop's LAN install).
 * A secure cookie is dropped by the browser over http, which would log the user out at once.
 */
function isSecurePage() {
  if (typeof window !== "undefined") return window.location.protocol === "https:";
  return process.env.NODE_ENV === "production";
}

function cookieOptions() {
  return { expires: 7, path: "/", sameSite: "lax", secure: isSecurePage() };
}

/** Must match attributes used in `cookieOptions` or the browser may keep the cookie. */
function cookieRemovalOptions() {
  return { path: "/", sameSite: "lax", secure: isSecurePage() };
}

/** @returns {string | null} branch UUID */
export function getActiveBranchId() {
  if (typeof window === "undefined") return null;
  const raw = Cookies.get(ACTIVE_BRANCH_COOKIE_KEY);
  return isId(raw) ? raw : null;
}

/** @param {number | string | null | undefined} branchId */
export function setActiveBranchId(branchId) {
  if (branchId == null || branchId === "") {
    clearActiveBranchId();
    return;
  }
  const id = toId(branchId);
  if (!isId(id)) {
    clearActiveBranchId();
    return;
  }
  Cookies.set(ACTIVE_BRANCH_COOKIE_KEY, id, cookieOptions());
}

export function clearActiveBranchId() {
  Cookies.remove(ACTIVE_BRANCH_COOKIE_KEY, cookieRemovalOptions());
}
