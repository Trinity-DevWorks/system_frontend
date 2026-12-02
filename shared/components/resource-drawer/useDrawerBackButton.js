"use client";

import { useEffect, useRef } from "react";

/** Open drawers, the top one last. @type {{ close: () => void }[]} */
const openDrawers = [];

/** The page's own history entry, put back when Back was pressed on an open drawer. */
let here = /** @type {{ state: unknown; href: string } | null} */ (null);

function handleBack(event) {
  const top = openDrawers[openDrawers.length - 1];
  if (!top || !here || window.location.href === here.href) return;
  event.stopImmediatePropagation();
  window.history.pushState(here.state, "", here.href);
  top.close();
}

/**
 * Browser Back on an open drawer closes the drawer instead of leaving the page, so edits are not lost:
 * `close` is the drawer's normal close (it asks first when there are unsaved changes).
 *
 * @param {boolean} open
 * @param {() => void} close
 */
export function useDrawerBackButton(open, close) {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    if (!open) return undefined;
    const entry = { close: () => closeRef.current() };
    openDrawers.push(entry);
    if (openDrawers.length === 1) window.__drawerBack = handleBack;
    const remember = () => {
      here = { state: window.history.state, href: window.location.href };
    };
    remember();
    // The address changes while a drawer is open (create becomes edit).
    const timer = window.setInterval(remember, 500);
    return () => {
      window.clearInterval(timer);
      openDrawers.splice(openDrawers.indexOf(entry), 1);
      if (openDrawers.length === 0) delete window.__drawerBack;
    };
  }, [open]);
}
