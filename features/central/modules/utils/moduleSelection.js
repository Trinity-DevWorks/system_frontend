/*
 * A tenant's module selection: `[{ code, disabled_resources: [] }]` (no React).
 * Mirrors the backend (ModuleEntitlementService::normalizeSelection, ModuleCatalog::warnings).
 */

export const CORE_MODULE_CODE = "core";

/**
 * @typedef {{ code: string, disabled_resources: string[] }} ModuleSelectionRow
 * @typedef {{ key: string, requires: string[], always_on: boolean }} ModulePage
 */

/** Core only (the starting point of a new tenant). @returns {ModuleSelectionRow[]} */
export function defaultModuleSelection() {
  return [{ code: CORE_MODULE_CODE, disabled_resources: [] }];
}

/**
 * Keeps core, drops duplicates, sorts pages.
 *
 * @param {unknown} value
 * @returns {ModuleSelectionRow[]}
 */
export function normalizeModuleSelection(value) {
  const rows = Array.isArray(value) ? value : [];
  /** @type {Map<string, Set<string>>} */
  const byCode = new Map();
  for (const row of rows) {
    const code = typeof row === "string" ? row : String(row?.code ?? "");
    if (!code) continue;
    const off = Array.isArray(row?.disabled_resources) ? row.disabled_resources.map(String) : [];
    byCode.set(code, new Set(off));
  }
  if (!byCode.has(CORE_MODULE_CODE)) byCode.set(CORE_MODULE_CODE, new Set());

  return [...byCode.entries()].map(([code, off]) => ({ code, disabled_resources: [...off].sort() }));
}

/**
 * `page => [pages it uses that are switched off]`, for pages of the chosen modules only.
 *
 * @param {ModuleSelectionRow[]} selection
 * @param {Record<string, any>[]} catalog modules from `GET modules` (with `pages`)
 * @returns {Record<string, string[]>}
 */
export function moduleSelectionWarnings(selection, catalog) {
  /** @type {Set<string>} */
  const enabled = new Set();
  /** @type {Set<string>} */
  const disabled = new Set();
  /** @type {Map<string, string[]>} */
  const requires = new Map();

  for (const row of selection) {
    const mod = catalog.find((m) => String(m.code) === row.code);
    for (const page of Array.isArray(mod?.pages) ? mod.pages : []) {
      requires.set(page.key, Array.isArray(page.requires) ? page.requires : []);
      if (row.disabled_resources.includes(page.key)) disabled.add(page.key);
      else enabled.add(page.key);
    }
  }

  /** @type {Record<string, string[]>} */
  const out = {};
  for (const page of enabled) {
    const missing = (requires.get(page) ?? []).filter((need) => disabled.has(need));
    if (missing.length) out[page] = missing;
  }
  return out;
}

/**
 * Switches the given pages back on.
 *
 * @param {ModuleSelectionRow[]} selection
 * @param {string[]} pages
 * @returns {ModuleSelectionRow[]}
 */
export function enableModulePages(selection, pages) {
  const set = new Set(pages);
  return selection.map((row) => ({
    ...row,
    disabled_resources: row.disabled_resources.filter((p) => !set.has(p)),
  }));
}

/**
 * Plan price + chosen modules for the plan's billing cycle, per currency.
 *
 * @param {ModuleSelectionRow[]} selection
 * @param {Record<string, any>[]} catalog
 * @param {{ price?: unknown, currency?: string, billing_cycle?: string } | null | undefined} plan
 * @returns {{ cycle: string, totals: { currency: string, amount: number }[], mismatch: boolean }}
 */
export function moduleSelectionTotals(selection, catalog, plan) {
  const cycle = plan?.billing_cycle === "yearly" ? "yearly" : "monthly";
  /** @type {Map<string, number>} */
  const totals = new Map();
  if (plan && plan.currency) totals.set(String(plan.currency), Number(plan.price ?? 0) || 0);

  for (const row of selection) {
    const mod = catalog.find((m) => String(m.code) === row.code);
    if (!mod) continue;
    const price = Number(cycle === "yearly" ? mod.yearly_price : mod.monthly_price) || 0;
    const currency = String(mod.currency ?? "USD");
    totals.set(currency, (totals.get(currency) ?? 0) + price);
  }

  return {
    cycle,
    totals: [...totals.entries()].map(([currency, amount]) => ({ currency, amount })),
    mismatch: totals.size > 1,
  };
}
