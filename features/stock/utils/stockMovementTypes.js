/** @type {readonly string[]} */
export const STOCK_MOVEMENT_TYPE_VALUES = [
  "adjustment",
  "opening",
  "sale",
  "sales_return",
  "purchase",
  "purchase_return",
  "transfer_in",
  "transfer_out",
  "transfer_return",
  "production_in",
  "production_out",
  "bundle_sale",
  "recipe_sale",
  "count",
  "revaluation",
  "landed_cost",
];

/**
 * @param {(key: string) => string} t `useTranslations("Stock")`
 * @param {string | null | undefined} type
 * @returns {string}
 */
export function getStockMovementTypeLabel(t, type) {
  const key = typeof type === "string" ? type.trim() : "";
  if (!key) return "—";
  return t(`movementType_${key}`);
}
