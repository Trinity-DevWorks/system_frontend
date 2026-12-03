/**
 * Runs in the page head, before the router's own listener: Back must reach an open drawer first.
 */
export const DRAWER_BACK_BOOT_SCRIPT =
  'window.addEventListener("popstate",function(e){if(window.__drawerBack)window.__drawerBack(e)},true);';
