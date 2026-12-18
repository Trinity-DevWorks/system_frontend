"use client";

import { RecordLockContext } from "@/lib/record-lock/RecordLockContext";
import { recordLockPath } from "@/lib/record-lock/recordLockPaths";
import { useRecordLock } from "@/lib/record-lock/useRecordLock";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";

/**
 * Record locking for a drawer host: a drawer opened in **edit** takes the record's lock. Held
 * by someone else (or the record changed while this screen's lock had lapsed) → the drawer
 * shows the same form read-only, with a banner (ResourceCrudDrawer → RecordLockBanner).
 *
 * @param {{
 *   featureId: string,
 *   recordId: string | number | null,
 *   mode: "create" | "edit" | "view",
 *   open: boolean,
 *   children: (mode: "create" | "edit" | "view", reloadKey: number) => import("react").ReactNode,
 * }} props
 */
export default function RecordLockGate({ featureId, recordId, mode, open, children }) {
  const queryClient = useQueryClient();
  const path = recordLockPath(featureId, recordId == null ? null : String(recordId));
  const lock = useRecordLock({ path, enabled: open && mode === "edit" && path != null });
  const [reloadKey, setReloadKey] = useState(0);
  const { retry } = lock;

  const reload = useCallback(() => {
    queryClient.invalidateQueries();
    setReloadKey((k) => k + 1);
    retry();
  }, [queryClient, retry]);

  const value = useMemo(() => ({ ...lock, reload }), [lock, reload]);
  const blocked = mode === "edit" && (lock.status === "locked" || lock.status === "changed" || lock.status === "offline");

  return (
    <RecordLockContext.Provider value={path ? value : null}>
      {children(blocked ? "view" : mode, reloadKey)}
    </RecordLockContext.Provider>
  );
}
