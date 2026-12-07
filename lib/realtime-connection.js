"use client";

/**
 * Realtime connection state for the tenant app (Reverb over pusher-js).
 *
 * The pattern: while the socket is connected, data that the server pushes changes for is not polled
 * at all; when the socket drops, polling takes over (`fallbackInterval`); when it reconnects, every
 * subscriber re-syncs once, because events may have been missed while it was down.
 */

import { getEcho, isReverbConfigured } from "@/lib/echo";
import { useEffect, useRef, useSyncExternalStore } from "react";

/** Very slow safety poll while connected (a missed event is corrected within this time). */
export const REALTIME_SAFETY_POLL_MS = 30 * 60_000;

/** @type {Set<() => void>} */
const listeners = new Set();
/** @type {Set<() => void>} */
const resyncListeners = new Set();
/** @type {any} the pusher-js client we listen to */
let boundPusher = null;
let connected = false;
let connectedBefore = false;

function emit() {
  listeners.forEach((fn) => fn());
}

/** Listens to the current Echo socket (once per Echo instance). */
function bind() {
  if (typeof window === "undefined" || !isReverbConfigured()) return;
  /** @type {any} */
  const pusher = getEcho()?.connector?.pusher;
  if (!pusher?.connection || pusher === boundPusher) return;
  boundPusher = pusher;
  connected = pusher.connection.state === "connected";
  connectedBefore = connected;

  pusher.connection.bind("state_change", (/** @type {{ previous: string, current: string }} */ states) => {
    if (pusher !== boundPusher) return;
    const now = states.current === "connected";
    // Back after a drop (not the first connect): events may have been missed.
    if (now && states.previous !== "connected" && connectedBefore) {
      resyncListeners.forEach((fn) => fn());
    }
    if (now) connectedBefore = true;
    if (now !== connected) {
      connected = now;
      emit();
    }
  });
  emit();
}

/** @param {() => void} onChange */
function subscribe(onChange) {
  bind();
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/**
 * True while the realtime socket is connected. Without Reverb configured it is always false, so
 * callers keep polling.
 */
export function useRealtimeConnected() {
  return useSyncExternalStore(
    subscribe,
    () => connected,
    () => false,
  );
}

/**
 * Polling interval for data the server pushes changes for: none-ish while connected, the given
 * fallback while the socket is down.
 *
 * @param {number} fallbackInterval ms
 */
export function useFallbackPollInterval(fallbackInterval) {
  const isConnected = useRealtimeConnected();
  return isConnected ? REALTIME_SAFETY_POLL_MS : fallbackInterval;
}

/**
 * Runs `onResync` when the socket reconnects after a drop.
 *
 * @param {() => void} onResync
 */
export function useRealtimeResync(onResync) {
  const ref = useRef(onResync);
  useEffect(() => {
    ref.current = onResync;
  }, [onResync]);

  useEffect(() => {
    bind();
    const fn = () => ref.current();
    resyncListeners.add(fn);
    return () => {
      resyncListeners.delete(fn);
    };
  }, []);
}
