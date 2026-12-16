import { resolveHostMode } from "@/lib/runtime-mode";
import { headers } from "next/headers";

/** @typedef {"central" | "tenant"} HostSurface */

function firstForwardedHost(headerValue) {
  if (!headerValue) return "";
  return headerValue.split(",")[0].trim();
}

/**
 * Which visual identity the request host gets: the platform console (central
 * domain) or a tenant workspace. Read on the server so the first paint is right.
 *
 * @returns {Promise<HostSurface>}
 */
export async function getHostSurface() {
  const h = await headers();
  const host = firstForwardedHost(h.get("x-forwarded-host")) || h.get("host") || "";
  return resolveHostMode(host).isCentral ? "central" : "tenant";
}
