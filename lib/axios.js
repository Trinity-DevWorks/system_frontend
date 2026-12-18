/**
 * Shared Axios clients for central/tenant APIs.
 * Used to apply common auth, base URL resolution, and response/error normalization.
 */
import axios from "axios";
import { getCentralApiUrl, getTenantApiUrl } from "@/lib/config";
import { getApiErrorDisplay, isApiError, isApiSuccess } from "@/lib/api-envelope";
import {
  getLocaleFromPathname,
  withLocalePrefix,
} from "@/lib/locale-path";
import { stashPendingAuthErrorCode } from "@/lib/pending-auth-error";
import { resolveHostMode } from "@/lib/runtime-mode";
import { clearSessionToken, getSessionToken } from "@/lib/session";
import { getActiveBranchId } from "@/lib/active-branch";
import { LICENCE_CHANGED_EVENT } from "@/lib/licence-events";
import {
  RECORD_LOCK_HEADER,
  RECORD_VERSION_HEADER,
  lockForUrl,
  rememberVersionForUrl,
} from "@/lib/record-lock/recordLockStore";

function maybeRedirectToLogin(errorCode) {
  if (typeof window === "undefined") return;
  if (window.location.pathname.includes("/login")) return;
  if (errorCode) {
    stashPendingAuthErrorCode(errorCode);
  }
  const locale = getLocaleFromPathname(window.location.pathname);
  window.location.href = withLocalePrefix(locale, "/login");
}

/** Tenant maintenance: keep the session, show the maintenance page until it is over. */
function maybeRedirectToMaintenance() {
  if (typeof window === "undefined") return;
  if (window.location.pathname.includes("/maintenance")) return;
  const locale = getLocaleFromPathname(window.location.pathname);
  window.location.href = withLocalePrefix(locale, "/maintenance");
}

function toApiError(message, details) {
  const error = new Error(message);
  error.details = details;
  return error;
}

function normalizeApiPayload(payload) {
  if (isApiSuccess(payload)) {
    return payload.data ?? payload;
  }

  if (isApiError(payload)) {
    const { message, code, errors, params } = getApiErrorDisplay(payload);
    // Prefer code for UI i18n; keep English API text out of Error.message.
    throw toApiError(code ? "Request failed" : message, { code, errors, params });
  }

  return payload;
}

function createApiClient(mode) {
  const client = axios.create({
    timeout: 15000,
    withCredentials: true,
    headers: {
      Accept: "application/json",
    },
    // Empty bodies (204 / blank 200) must not throw SyntaxError via JSON.parse("").
    transformResponse: [
      (data) => {
        if (data == null || data === "") return null;
        if (typeof data !== "string") return data;
        try {
          return JSON.parse(data);
        } catch (err) {
          if (String(err?.message ?? "").includes("JSON")) {
            return data;
          }
          throw err;
        }
      },
    ],
  });

  client.interceptors.request.use((config) => {
    const nextConfig = { ...config };
    const token = getSessionToken(mode);

    if (token) {
      nextConfig.headers = {
        ...nextConfig.headers,
        Authorization: `Bearer ${token}`,
      };
    }

    if (mode === "tenant") {
      const branchId = getActiveBranchId();
      if (branchId != null) {
        nextConfig.headers = {
          ...nextConfig.headers,
          "X-Branch-Id": String(branchId),
        };
      }
    }

    // Edit lock (record locking): writes under a record this tab holds carry its lock and version.
    if (mode === "tenant" && String(nextConfig.method ?? "get").toLowerCase() !== "get") {
      const lock = lockForUrl(String(nextConfig.url ?? ""));
      if (lock) {
        nextConfig.headers = {
          ...nextConfig.headers,
          [RECORD_LOCK_HEADER]: lock.token,
          ...(lock.version ? { [RECORD_VERSION_HEADER]: lock.version } : {}),
        };
      }
    }

    if (!(nextConfig.data instanceof FormData)) {
      nextConfig.headers = {
        "Content-Type": "application/json",
        ...nextConfig.headers,
      };
    }

    if (mode === "central") {
      nextConfig.baseURL = getCentralApiUrl("");
    } else {
      const hostname =
        typeof window !== "undefined" ? window.location.hostname : "";
      const { tenantSlug } = resolveHostMode(hostname);
      if (!tenantSlug) {
        throw toApiError("Tenant hostname is required for tenant requests.");
      }
      nextConfig.baseURL = getTenantApiUrl(tenantSlug, "");
    }

    return nextConfig;
  });

  client.interceptors.response.use(
    (response) => {
      if (mode === "tenant") {
        rememberVersionForUrl(
          String(response?.config?.url ?? ""),
          response?.headers?.[RECORD_VERSION_HEADER.toLowerCase()],
        );
      }
      return response;
    },
    (error) => {
      const status = error?.response?.status;
      const body = error?.response?.data;
      const errorCode =
        body && typeof body === "object" ? body.code : undefined;
      const reqUrl = String(error?.config?.url ?? "");
      const isLogoutRequest = /\blogout\b/i.test(reqUrl);

      if (errorCode === "TENANT_MAINTENANCE") {
        maybeRedirectToMaintenance();
      }

      // Local install licence lock / read-only: the shell banner re-reads the licence state.
      if (status === 402 && typeof errorCode === "string" && errorCode.startsWith("LICENCE_") && typeof window !== "undefined") {
        window.dispatchEvent(new Event(LICENCE_CHANGED_EVENT));
      }

      const isSessionBlockedCode =
        errorCode === "ACCOUNT_INACTIVE" || errorCode === "TENANT_SUSPENDED";
      if (status === 401 || isSessionBlockedCode) {
        clearSessionToken(mode);
        if (!isLogoutRequest) {
          maybeRedirectToLogin(isSessionBlockedCode ? errorCode : "UNAUTHORIZED");
        }
      }

      if (body && typeof body === "object") {
        try {
          const normalized = normalizeApiPayload(body);
          throw toApiError("Request failed", normalized);
        } catch (normalizedError) {
          return Promise.reject(normalizedError);
        }
      }

      return Promise.reject(error);
    },
  );

  return client;
}

async function request(client, method, endpoint, data, config = {}) {
  const response = await client.request({
    method,
    url: endpoint,
    data,
    ...config,
  });

  return normalizeApiPayload(response.data);
}

export const centralApiClient = createApiClient("central");
export const tenantApiClient = createApiClient("tenant");

export async function centralRequest(method, endpoint, data = null, config = {}) {
  return request(centralApiClient, method, endpoint, data, config);
}

export async function tenantRequest(method, endpoint, data = null, config = {}) {
  return request(tenantApiClient, method, endpoint, data, config);
}
