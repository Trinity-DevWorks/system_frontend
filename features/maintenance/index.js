/**
 * Public API of the tenant maintenance feature (central maintenance mode, tenant side).
 *
 * The route entry (`app/[locale]/maintenance/page.js`) imports `pages/MaintenancePage` directly.
 */

export * from "./api/maintenanceStatus.api";
export { default as MaintenanceBanner } from "./components/MaintenanceBanner";
