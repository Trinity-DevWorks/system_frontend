"use client";

import { createContext, useContext } from "react";

/**
 * The edit lock of the drawer being shown (set by the drawer host, read by ResourceCrudDrawer
 * for its banner). Null outside a lockable drawer.
 *
 * @type {import("react").Context<(import("@/lib/record-lock/useRecordLock").RecordLockState & {
 *   retry: () => void,
 *   takeOver: () => void,
 *   reload: () => void,
 * }) | null>}
 */
export const RecordLockContext = createContext(null);

export function useRecordLockContext() {
  return useContext(RecordLockContext);
}
