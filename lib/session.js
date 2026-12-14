/**
 * Auth token cookie utilities.
 * Used to set/get/clear central and tenant session tokens in the browser.
 */
import Cookies from "js-cookie";
import { CENTRAL_TOKEN_KEY, TENANT_TOKEN_KEY } from "@/lib/auth-constants";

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

export function setSessionToken(mode, token) {
  const key = mode === "central" ? CENTRAL_TOKEN_KEY : TENANT_TOKEN_KEY;
  Cookies.set(key, token, cookieOptions());
}

export function clearSessionToken(mode) {
  const key = mode === "central" ? CENTRAL_TOKEN_KEY : TENANT_TOKEN_KEY;
  Cookies.remove(key, cookieRemovalOptions());
}

export function clearAllSessionTokens() {
  Cookies.remove(CENTRAL_TOKEN_KEY, cookieRemovalOptions());
  Cookies.remove(TENANT_TOKEN_KEY, cookieRemovalOptions());
}

export function getSessionToken(mode) {
  const key = mode === "central" ? CENTRAL_TOKEN_KEY : TENANT_TOKEN_KEY;
  return Cookies.get(key);
}
