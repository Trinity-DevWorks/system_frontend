/**
 * Tab keys, form defaults, drawer title, active tab resolution, and create save-menu items.
 *
 * Used by:
 * - drawer/ItemDrawer.js
 * - drawer/hooks/useItemDrawerActions.js
 */

/**
 * @param {boolean} tabsEnabled
 * @param {boolean} showRecipeTab
 * @param {boolean} showBundleTab
 * @param {boolean} [showReplenishmentTab]
 * @param {boolean} [showVariantsTab]
 */
export function getAllowedTabKeys(
  tabsEnabled,
  showRecipeTab,
  showBundleTab,
  showReplenishmentTab = false,
  showVariantsTab = false,
) {
  const keys = ["general"];
  if (!tabsEnabled) return keys;
  keys.push("uoms", "priceHistory");
  if (showVariantsTab) keys.push("variants");
  if (showRecipeTab) keys.push("recipe");
  if (showBundleTab) keys.push("bundle");
  if (showReplenishmentTab) keys.push("replenishment");
  keys.push("suppliers", "attachments");
  return keys;
}

/**
 * @param {string} activeTab
 * @param {readonly string[]} allowedTabKeys
 */
export function resolveActiveTab(activeTab, allowedTabKeys) {
  return allowedTabKeys.includes(activeTab) ? activeTab : "general";
}

/**
 * @param {"create" | "edit" | "view"} mode
 * @param {(key: string) => string} t
 */
export function getItemDrawerTitle(mode, t) {
  return mode === "create" ? t("drawerTitleCreate") : mode === "view" ? t("drawerTitleView") : t("drawerTitleEdit");
}

/**
 * @param {"keep" | "new" | "close" | null | undefined} lastCreateIntent
 * @param {(intent: "keep" | "new" | "close") => string} createIntentLabel
 */
export function getCreateSaveMenuItems(lastCreateIntent, createIntentLabel) {
  const all = /** @type {const} */ (["keep", "new", "close"]);
  return all.filter((key) => key !== lastCreateIntent).map((key) => ({ key, label: createIntentLabel(key) }));
}

export function getItemDrawerDefaults() {
  return {
    name: "",
    sku: "",
    item_code: undefined,
    plu_code: undefined,
    is_scale_item: false,
    make_on_sale: false,
    return_default: undefined,
    shelf_life_days: undefined,
    item_type_id: undefined,
    category_id: undefined,
    brand_id: undefined,
    unit_group_id: undefined,
    vat_group_id: undefined,
    description: undefined,
    track_inventory: true,
    track_lots: false,
    track_serials: false,
    warranty_months: null,
    costing_method: "",
    costing_method_locked: false,
    allow_sale: true,
    allow_purchase: true,
    allow_return: true,
    open_price: false,
    allow_price_change: true,
    allow_discount: true,
    negative_stock: "",
    is_landed_cost: false,
    is_fixed_asset: false,
    fixed_asset_category_id: undefined,
    weight: undefined,
    volume: undefined,
    is_active: true,
    ticket_name: undefined,
    kitchen_name: undefined,
    send_to_kitchen: false,
    qr_enabled: false,
    qr_description: undefined,
    pos_name: undefined,
    color: undefined,
  };
}
