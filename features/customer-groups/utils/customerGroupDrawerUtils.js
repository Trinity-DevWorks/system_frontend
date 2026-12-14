import { toId } from "@/shared/utils/id";
/*
 * Plain helper functions and small constants for the customer group drawer (no React).
 */

/** @typedef {"keep" | "new" | "close"} CustomerGroupCreateSaveIntent */

export const CUSTOMER_GROUP_CREATE_SAVE_INTENT_KEY = "customerGroupDrawer:createSaveIntent";
export const CUSTOMER_GROUP_CREATE_SAVE_INTENT_EVENT = "customerGroupDrawer:createSaveIntent:change";

const CODE_PATTERN = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;

/**
 * @param {import("antd").FormInstance} form
 * @param {{ code: string; name: string; is_active: boolean }} defaults
 */
export function isCreateDirtyVsDefaults(form, defaults) {
  const v = form.getFieldsValue(true);
  const code = String(v.code ?? "").trim().toUpperCase();
  const name = String(v.name ?? "").trim();
  const isActive = v.is_active !== false;

  if (code !== String(defaults.code ?? "").trim().toUpperCase()) return true;
  if (name !== String(defaults.name ?? "").trim()) return true;
  if (isActive !== Boolean(defaults.is_active)) return true;
  if ((v.price_list_id ?? null) !== (defaults.price_list_id ?? null)) return true;
  return false;
}

/**
 * @param {import("antd").FormInstance} form
 * @param {Record<string, unknown>} row
 */
export function isEditDirtyVsLoaded(form, row) {
  const v = form.getFieldsValue(true);
  const code = String(v.code ?? "").trim().toUpperCase();
  const name = String(v.name ?? "").trim();
  const isActive = v.is_active !== false;

  if (code !== String(row.code ?? "").trim().toUpperCase()) return true;
  if (name !== String(row.name ?? "").trim()) return true;
  if (isActive !== Boolean(row.is_active)) return true;
  if (v.price_list_id !== undefined && row.price_list_id !== undefined && (v.price_list_id ?? null) !== (row.price_list_id ?? null)) return true;
  return false;
}

/**
 * @param {string} code
 * @param {string} name
 */
export function requiredFieldsValid(code, name) {
  const c = String(code ?? "").trim().toUpperCase();
  const n = String(name ?? "").trim();
  if (!c || !n) return false;
  if (!CODE_PATTERN.test(c)) return false;
  return true;
}

/** @param {Record<string, unknown>} row */
export function toCustomerGroupCacheRow(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    is_active: row.is_active !== false,
    price_list_id: row.price_list_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** @param {unknown[]} list */
export function sortCustomerGroupsByName(list) {
  return [...list].sort((a, b) =>
    String(/** @type {{ name?: string }} */ (a).name ?? "").localeCompare(
      String(/** @type {{ name?: string }} */ (b).name ?? ""),
      undefined,
      { sensitivity: "base" },
    ),
  );
}

/** @param {Record<string, unknown>} values */
export function customerGroupFormValuesToPayload(values) {
  return {
    code: String(values.code ?? "").trim().toUpperCase(),
    name: String(values.name ?? "").trim(),
    is_active: values.is_active !== false,
    ...(values.price_list_id !== undefined ? { price_list_id: values.price_list_id == null ? null : toId(values.price_list_id) } : {}),
  };
}
