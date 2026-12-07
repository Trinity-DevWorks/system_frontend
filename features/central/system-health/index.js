/**
 * Public API of the central system health feature.
 *
 * Code inside `features/central/system-health/` imports siblings by relative path, not
 * through this barrel. The route entry (`app/[locale]/central/system-health/page.js`)
 * imports `pages/SystemHealthPage` directly.
 */

export * from "./api/systemHealth.api";
export * from "./queries/systemHealthQueryKeys";
