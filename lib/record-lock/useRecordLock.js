"use client";

import { tenantRequest } from "@/lib/axios";
import {
  clearActiveLock,
  getActiveLock,
  setActiveLock,
  TAB_ID,
} from "@/lib/record-lock/recordLockStore";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * @typedef {{ name: string, since: string, place: string, same_user: "yes" | "no" }} RecordLockHolder
 * @typedef {{
 *   status: "off" | "pending" | "mine" | "locked" | "changed" | "offline" | "error",
 *   holder: RecordLockHolder | null,
 * }} RecordLockState
 */

const DEFAULT_RENEW_SECONDS = 30;

/** @param {unknown} error */
function lockedHolder(error) {
  const details = /** @type {{ code?: string, params?: RecordLockHolder } | undefined} */ (
    /** @type {{ details?: unknown }} */ (error)?.details
  );
  return details?.code === "RECORD_LOCKED" ? (details.params ?? null) : undefined;
}

/** @param {unknown} error */
function errorCode(error) {
  return /** @type {{ details?: { code?: string } }} */ (error)?.details?.code;
}

/** Freeing a lock names its record, so a lock held on the other server is freed there. */
function release(path, token) {
  return tenantRequest("DELETE", `record-locks/${token}?path=${encodeURIComponent(path)}`).catch(() => {});
}

/**
 * Takes the edit lock on a record while `enabled`, renews it, and frees it when disabled or
 * unmounted. While held, the HTTP client sends it with the record's writes (recordLockStore).
 *
 * @param {{ path: string | null, enabled: boolean }} args
 * @returns {RecordLockState & { retry: () => void, takeOver: () => void, restart: () => void }}
 */
export function useRecordLock({ path, enabled }) {
  // The answer for one take (path + attempt); anything else shows as pending / off.
  const [state, setState] = useState(/** @type {RecordLockState & { key: string }} */ ({ key: "", status: "off", holder: null }));
  const [attempt, setAttempt] = useState({ n: 0, takeOver: false });
  const tokenRef = useRef(/** @type {string | null} */ (null));

  useEffect(() => {
    if (!enabled || !path) return undefined;

    const key = `${path}#${attempt.n}`;
    let cancelled = false;
    /** @type {number | undefined} */
    let timer;

    /** @param {boolean} renewing */
    const take = async (renewing) => {
      const known = renewing ? getActiveLock(path) : null;
      try {
        const data = /** @type {{ token: string, version: string | null, changed: boolean, renew_seconds?: number }} */ (
          await tenantRequest("POST", "record-locks", {
            path,
            token: renewing ? tokenRef.current : null,
            version: known?.version ?? null,
            take_over: !renewing && attempt.takeOver,
            tab: TAB_ID,
          })
        );
        if (cancelled) {
          if (!renewing) {
            release(path, data.token);
          }
          return;
        }
        tokenRef.current = data.token;
        setActiveLock(path, data.token, renewing && known?.version ? known.version : data.version);
        setState({ key, status: data.changed ? "changed" : "mine", holder: null });
        const seconds = Number(data.renew_seconds) > 0 ? Number(data.renew_seconds) : DEFAULT_RENEW_SECONDS;
        timer = window.setTimeout(() => take(true), seconds * 1000);
      } catch (error) {
        if (cancelled) return;
        const holder = lockedHolder(error);
        if (holder !== undefined) {
          clearActiveLock(path);
          tokenRef.current = null;
          setState({ key, status: "locked", holder });
          return;
        }
        // Cloud: this branch runs on its own shop server, which is offline → view only.
        if (errorCode(error) === "BRANCH_RUNS_OFFLINE") {
          clearActiveLock(path);
          tokenRef.current = null;
          setState({ key, status: "offline", holder: null });
          return;
        }
        // Network trouble: keep what we have and try again soon; the server's lease and
        // version check cover the gap.
        if (!renewing) setState({ key, status: "error", holder: null });
        timer = window.setTimeout(() => take(tokenRef.current != null), DEFAULT_RENEW_SECONDS * 1000);
      }
    };

    take(false);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      const token = tokenRef.current;
      tokenRef.current = null;
      if (token) {
        clearActiveLock(path, token);
        release(path, token);
      }
    };
  }, [enabled, path, attempt]);

  const retry = useCallback(() => setAttempt((a) => ({ n: a.n + 1, takeOver: false })), []);
  const takeOver = useCallback(() => setAttempt((a) => ({ n: a.n + 1, takeOver: true })), []);

  const current = `${path}#${attempt.n}`;
  /** @type {RecordLockState} */
  const shown =
    !enabled || !path
      ? { status: "off", holder: null }
      : state.key === current
        ? { status: state.status, holder: state.holder }
        : { status: "pending", holder: null };

  return { ...shown, retry, takeOver, restart: retry };
}
