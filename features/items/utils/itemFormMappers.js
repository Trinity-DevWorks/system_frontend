/**
 * Item form mappers — type helpers, record ↔ form values, API payload, list sort.
 *
 * Used by:
 * - drawer/utils/itemDirtyChecks.js
 * - drawer/utils/itemDrawerUtils.js (barrel)
 * - drawer/ItemDrawer.js
 * - drawer/hooks/useItemDrawerData.js
 * - drawer/hooks/useItemDrawerEditBaseline.js
 * - drawer/hooks/useItemDrawerMutations.js
 * - drawer/utils/itemDrawerOptionMappers.js
 * - drawer/utils/itemDrawerMutationCache.js
 * - drawer/panels/bundle/ItemBundlePanel.js
 * - drawer/panels/recipe/ItemRecipePanel.js
 */

import { RESTAURANT_FEATURES } from "@/lib/business-profile";
import { normalizeHexColor } from "@/lib/drawer/normalizeHexColor";
import { ITEM_TYPE_FLAG_DEFAULTS } from "./itemDrawerConstants";
import { toId } from "@/shared/utils/id";

/** Matches backend RecipeRules allowed / disallowed ingredient types. */
const RECIPE_INGREDIENT_TYPE_CODES = new Set(["INGREDIENT", "INVENTORY", "PRODUCE"]);
const RECIPE_DISALLOWED_INGREDIENT_TYPE_CODES = new Set(["BUNDLE", "SERVICE", "NON_INVENTORY"]);

function optionalRelationId(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** @param {unknown} value */
function optionalColor(value) {
  if (value == null || value === "") return null;
  const normalized = normalizeHexColor(String(value));
  return normalized || null;
}

/** @param {unknown} value */
function optionalPosText(value) {
  if (value == null || value === "") return null;
  const text = String(value).trim();
  return text === "" ? null : text;
}

/**
 * @param {unknown} row
 */
export function getItemTypeCode(row) {
  if (!row || typeof row !== "object") return "";
  const type = /** @type {{ code?: string }} */ (row).item_type ?? row;
  if (type && typeof type === "object") {
    return String(/** @type {{ code?: string }} */ (type).code ?? "").toUpperCase();
  }
  return "";
}

/**
 * @param {unknown} record
 */
export function isBundleItem(record) {
  return getItemTypeCode(record) === "BUNDLE";
}

/**
 * @param {unknown} record
 */
export function isProduceItem(record) {
  return getItemTypeCode(record) === "PRODUCE";
}

/**
 * Items that can appear on a recipe line (excludes the produced item, inactive,
 * non-stock, and types the API rejects).
 *
 * @param {unknown} record
 * @param {string | number | null | undefined} producedItemId
 */
export function isAllowedRecipeIngredient(record, producedItemId) {
  if (!record || typeof record !== "object") return false;
  const row = /** @type {{ id?: string | number; is_active?: boolean; track_inventory?: boolean }} */ (record);
  if (producedItemId != null && String(row.id) === String(producedItemId)) return false;
  if (row.is_active === false) return false;
  if (row.track_inventory === false) return false;
  const code = getItemTypeCode(record);
  if (RECIPE_DISALLOWED_INGREDIENT_TYPE_CODES.has(code)) return false;
  // Names payloads can omit item_type; the API allows an empty type code.
  if (code !== "" && !RECIPE_INGREDIENT_TYPE_CODES.has(code)) return false;
  return true;
}

/**
 * @param {unknown[]} types
 * @param {number | undefined} typeId
 */
export function findItemTypeById(types, typeId) {
  if (typeId == null) return null;
  return types.find((t) => /** @type {{ id?: number }} */ (t).id === typeId) ?? null;
}

/**
 * @param {unknown} typeRow
 */
export function flagsForItemType(typeRow) {
  const code = String(/** @type {{ code?: string }} */ (typeRow)?.code ?? "").toUpperCase();
  return ITEM_TYPE_FLAG_DEFAULTS[code] ?? ITEM_TYPE_FLAG_DEFAULTS.INVENTORY;
}

/**
 * @param {Record<string, unknown>} values
 */
export function itemFormValuesToPayload(values) {
  const itemCode = values.item_code != null && String(values.item_code).trim() !== ""
    ? String(values.item_code).trim()
    : null;

  return {
    name: String(values.name ?? "").trim(),
    sku: values.sku != null && String(values.sku).trim() !== "" ? String(values.sku).trim() : null,
    item_code: itemCode,
    plu_code: values.plu_code ? String(values.plu_code).trim() : null,
    is_scale_item: values.allow_sale !== false && values.is_scale_item === true,
    shelf_life_days:
      values.allow_sale !== false && values.is_scale_item === true && values.shelf_life_days != null && values.shelf_life_days !== ""
        ? Number(values.shelf_life_days)
        : null,
    item_type_id: toId(values.item_type_id),
    make_on_sale: values.make_on_sale === true,
    return_default: values.return_default === "restock" || values.return_default === "waste" ? values.return_default : null,
    category_id: optionalRelationId(values.category_id),
    brand_id: values.brand_id != null && values.brand_id !== "" ? toId(values.brand_id) : null,
    unit_group_id: toId(values.unit_group_id),
    vat_group_id: optionalRelationId(values.vat_group_id),
    description: values.description ? String(values.description).trim() : null,
    ticket_name: values.allow_sale === true && values.ticket_name ? String(values.ticket_name).trim() : null,
    kitchen_name: values.allow_sale === true && values.kitchen_name ? String(values.kitchen_name).trim() : null,
    // Retail: kitchen fields are hidden, so never send an item to a kitchen.
    send_to_kitchen: RESTAURANT_FEATURES && values.allow_sale === true && values.send_to_kitchen === true,
    qr_enabled: values.allow_sale === true && values.qr_enabled === true,
    qr_description:
      values.allow_sale === true && values.qr_enabled === true && values.qr_description
        ? String(values.qr_description).trim()
        : null,
    pos_name: values.allow_sale === true ? optionalPosText(values.pos_name) : null,
    color: values.allow_sale === true ? optionalColor(values.color) : null,
    track_inventory: values.track_inventory === true,
    track_lots: values.track_inventory === true && values.track_lots === true,
    track_serials: values.track_inventory === true && values.track_serials === true,
    warranty_months:
      values.track_inventory === true && values.track_serials === true && Number(values.warranty_months) > 0
        ? Math.round(Number(values.warranty_months))
        : null,
    costing_method:
      values.track_inventory === true && values.costing_method
        ? String(values.costing_method)
        : null,
    allow_sale: values.allow_sale === true,
    allow_purchase: values.allow_purchase === true,
    allow_return: values.allow_return !== false,
    open_price: values.open_price === true,
    allow_price_change: values.allow_price_change !== false,
    allow_discount: values.allow_discount !== false,
    // Lots and serials never go negative; '' = the warehouse's rule.
    negative_stock: values.track_lots || values.track_serials ? null : values.negative_stock === "allow" || values.negative_stock === "never" ? values.negative_stock : null,
    is_landed_cost: values.track_inventory !== true && values.is_fixed_asset !== true && values.is_landed_cost === true,
    is_fixed_asset: values.track_inventory !== true && values.is_landed_cost !== true && values.is_fixed_asset === true,
    fixed_asset_category_id: values.track_inventory !== true && values.is_fixed_asset === true && values.fixed_asset_category_id != null
      ? toId(values.fixed_asset_category_id)
      : null,
    weight: optionalMeasure(values.weight),
    volume: optionalMeasure(values.volume),
    is_active: values.is_active !== false,
  };
}

/** @param {Record<string, unknown>} row */
export function toItemCacheRow(row) {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    item_code: row.item_code ?? null,
    parent_item_id: row.parent_item_id ?? null,
    plu_code: row.plu_code ?? null,
    is_scale_item: Boolean(row.is_scale_item),
    item_type_id: row.item_type_id ?? row.item_type?.id ?? null,
    item_type: row.item_type ?? null,
    category_id: row.category_id ?? row.category?.id ?? null,
    category: row.category ?? null,
    brand_id: row.brand_id ?? row.brand?.id ?? null,
    brand: row.brand ?? null,
    unit_group_id: row.unit_group_id ?? row.unit_group?.id ?? null,
    unit_group: row.unit_group ?? null,
    base_uom_id: row.base_uom_id ?? row.base_uom?.id ?? null,
    base_uom: row.base_uom ?? null,
    vat_group_id: row.vat_group_id ?? row.vat_group?.id ?? null,
    vat_group: row.vat_group ?? null,
    description: row.description ?? null,
    ticket_name: row.ticket_name ?? null,
    kitchen_name: row.kitchen_name ?? null,
    send_to_kitchen: row.send_to_kitchen,
    qr_enabled: row.qr_enabled,
    qr_description: row.qr_description ?? null,
    pos_name: row.pos_name ?? null,
    color: row.color ?? null,
    track_inventory: row.track_inventory,
    track_lots: row.track_lots,
    track_serials: row.track_serials,
    warranty_months: row.warranty_months ?? null,
    costing_method: row.costing_method ?? null,
    allow_sale: row.allow_sale,
    allow_purchase: row.allow_purchase,
    allow_return: row.allow_return,
    is_landed_cost: row.is_landed_cost === true,
    is_fixed_asset: row.is_fixed_asset === true,
    fixed_asset_category_id: row.fixed_asset_category_id ?? null,
    weight: row.weight ?? null,
    volume: row.volume ?? null,
    is_active: row.is_active,
    primary_image: row.primary_image ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * @param {Record<string, unknown>} r
 */
export function mapItemRecordToFormValues(r) {
  return {
    name: r.name ?? "",
    sku: r.sku ?? "",
    item_code: r.item_code ?? undefined,
    plu_code: r.plu_code ?? undefined,
    is_scale_item: Boolean(r.is_scale_item),
    shelf_life_days: r.shelf_life_days ?? undefined,
    make_on_sale: Boolean(r.make_on_sale),
    return_default: r.return_default ?? undefined,
    item_type_id: r.item_type_id ?? r.item_type?.id ?? undefined,
    category_id: r.category_id ?? r.category?.id ?? undefined,
    brand_id: r.brand_id ?? r.brand?.id ?? undefined,
    unit_group_id: r.unit_group_id ?? r.unit_group?.id ?? undefined,
    base_uom_id: r.base_uom_id ?? r.base_uom?.id ?? undefined,
    vat_group_id: r.vat_group_id ?? r.vat_group?.id ?? undefined,
    description: r.description ?? undefined,
    ticket_name: r.ticket_name ?? undefined,
    kitchen_name: r.kitchen_name ?? undefined,
    send_to_kitchen: Boolean(r.send_to_kitchen),
    qr_enabled: Boolean(r.qr_enabled),
    qr_description: r.qr_description ?? undefined,
    pos_name: r.pos_name ?? undefined,
    color: r.color ?? undefined,
    track_inventory: Boolean(r.track_inventory),
    track_lots: Boolean(r.track_lots),
    track_serials: Boolean(r.track_serials),
    warranty_months: r.warranty_months ?? null,
    costing_method: r.costing_method ?? "",
    // Shown on the form only, never sent.
    costing_method_locked: r.costing_method_locked === true,
    allow_sale: Boolean(r.allow_sale),
    allow_purchase: Boolean(r.allow_purchase),
    allow_return: r.allow_return !== false,
    open_price: r.open_price === true,
    allow_price_change: r.allow_price_change !== false,
    allow_discount: r.allow_discount !== false,
    negative_stock: r.negative_stock ?? "",
    is_landed_cost: r.is_landed_cost === true,
    is_fixed_asset: r.is_fixed_asset === true,
    fixed_asset_category_id: r.fixed_asset_category_id ?? undefined,
    weight: r.weight != null && r.weight !== "" ? Number(r.weight) : undefined,
    volume: r.volume != null && r.volume !== "" ? Number(r.volume) : undefined,
    is_active: r.is_active !== false,
  };
}

/**
 * @param {string} name
 * @param {unknown} unitGroupId
 */
export function requiredGeneralFieldsValid(name, unitGroupId) {
  return (
    String(name ?? "").trim().length > 0 &&
    unitGroupId != null &&
    unitGroupId !== ""
  );
}

/** @param {unknown[]} list */
export function sortItemsByName(list) {
  return [...list].sort((a, b) =>
    String(/** @type {{ name?: string }} */ (a).name ?? "").localeCompare(
      String(/** @type {{ name?: string }} */ (b).name ?? ""),
      undefined,
      { sensitivity: "base" },
    ),
  );
}

/**
 * Weight / volume per base unit: empty means "not set".
 * @param {unknown} value
 * @returns {number | null}
 */
function optionalMeasure(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
