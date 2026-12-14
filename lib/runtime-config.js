/**
 * Settings read when the Next server starts, not baked in at build time.
 *
 * Why: one build must run in the cloud and on any shop PC. `NEXT_PUBLIC_*` values are frozen at
 * `next build`, so a shop's own settings (its tenant, its API port) come from these instead.
 *
 * Server side: read from process.env (ERP_LOCAL_TENANT, ERP_API_PORT, ERP_API_PATH, ERP_LOCAL_API_URL).
 * Browser: the root layout writes the same values into `window.__ERP_RUNTIME__` (see runtimeConfigScript).
 *
 * Local install ("single-tenant mode"): ERP_LOCAL_TENANT is set. The app then always works for that
 * tenant, whatever address the browser used (a LAN IP such as 192.168.1.10, a PC name, localhost).
 * Empty → the cloud behaviour: the tenant comes from the subdomain.
 */

export const RUNTIME_CONFIG_GLOBAL = "__ERP_RUNTIME__";

/**
 * @typedef {{ localTenant: string; apiPort: string; apiPath: string }} RuntimeConfig
 */

/** @type {RuntimeConfig} */
const EMPTY = { localTenant: "", apiPort: "", apiPath: "" };

/** @returns {RuntimeConfig} */
export function readServerRuntimeConfig() {
  const env = process.env;
  return {
    localTenant: String(env.ERP_LOCAL_TENANT ?? "").trim().toLowerCase(),
    apiPort: String(env.ERP_API_PORT ?? "").trim(),
    apiPath: String(env.ERP_API_PATH ?? "").trim().replace(/\/+$/, ""),
  };
}

/** @returns {RuntimeConfig} */
export function getRuntimeConfig() {
  if (typeof window !== "undefined") {
    return /** @type {any} */ (window)[RUNTIME_CONFIG_GLOBAL] ?? EMPTY;
  }
  return readServerRuntimeConfig();
}

/** Tenant id of a local install, or null in the cloud. */
export function getLocalTenant() {
  return getRuntimeConfig().localTenant || null;
}

export function isLocalInstall() {
  return getLocalTenant() != null;
}

/**
 * API base URL of a local install, without a trailing slash.
 * Browser: same host the user typed (works for any LAN IP), optional port and path
 * (e.g. ERP_API_PATH=/backend when one web server serves both on port 80).
 * Server: ERP_LOCAL_API_URL, else http://127.0.0.1:<port><path>.
 */
export function getLocalApiBase() {
  const { apiPort, apiPath } = getRuntimeConfig();
  if (typeof window !== "undefined") {
    const { protocol, hostname } = window.location;
    const host = hostname.includes(":") ? `[${hostname}]` : hostname;
    return `${protocol}//${host}${apiPort ? `:${apiPort}` : ""}${apiPath}`;
  }
  const explicit = String(process.env.ERP_LOCAL_API_URL ?? "").trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  return `http://127.0.0.1:${apiPort || "8000"}${apiPath}`;
}

/**
 * Inline script for the root layout: hands the server's runtime config to the browser
 * before any app code runs. `<` is escaped so the JSON can never close the script tag.
 */
export function runtimeConfigScript() {
  const json = JSON.stringify(readServerRuntimeConfig()).replace(/</g, "\\u003c");
  return `window.${RUNTIME_CONFIG_GLOBAL}=${json};`;
}
