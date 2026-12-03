/**
 * Audit event + auditable type labels for Audit Log UI.
 */

/** @type {readonly string[]} */
export const AUDIT_EVENT_VALUES = Object.freeze([
  "created",
  "updated",
  "deleted",
  "restored",
  "login",
  "login_failed",
  "logout",
  "password_reset",
  "download",
  "export",
]);

/** Common morph aliases from backend Relation::enforceMorphMap (all of them, for labels and filters). */
/** @type {readonly string[]} */
export const AUDIT_AUDITABLE_TYPE_VALUES = Object.freeze([
  "user",
  "role",
  "permission",
  "company_profile",
  "company_setting",
  "attachment",
  "brand",
  "category",
  "vat_group",
  "currency",
  "payment_method",
  "payment_term",
  "warehouse",
  "salesman",
  "customer",
  "customer_group",
  "supplier",
  "supplier_group",
  "item",
  "unit_group",
  "unit_of_measurement",
  "stock_transfer",
  "purchase_order",
  "purchase_order_line",
  "goods_receipt",
  "goods_receipt_line",
  "opening_stock",
  "opening_stock_line",
  "stock_adjustment",
  "stock_adjustment_line",
  "stock_adjustment_reason",
  "stock_revaluation",
  "stock_revaluation_line",
  "production",
  "production_line",
  "stock_count",
  "stock_count_line",
  "account",
  "account_mapping",
  "journal_entry",
  "fixed_asset_category",
  "fixed_asset",
  "fixed_asset_depreciation",
  "fiscal_year",
  "audit",
  "branch",
  "budget",
  "price_list",
  "price_list_item",
  "price_change",
  "cash_bank_account",
  "treasury_transfer",
  "expense_voucher",
  "recurring_template",
  "deferral_schedule",
  "customer_address",
  "customer_balance",
  "sales_quotation",
  "sales_quotation_line",
  "sales_order",
  "delivery_note",
  "landed_cost",
  "sales_order_line",
  "sales_credit_note",
  "customer_receipt",
  "customer_refund",
  "supplier_address",
  "customer_contact",
  "supplier_contact",
  "item_uom",
  "bundle_item",
  "recipe",
  "recipe_item",
  "stock_transfer_line",
  "stock_transfer_receipt",
  "stock_transfer_receipt_line",
  "stock_transfer_closure",
  "stock_transfer_closure_line",
  "purchase_invoice",
  "purchase_debit_note",
  "supplier_payment",
  "supplier_refund",
  "purchase_invoice_line",
  "item_warehouse_replenishment",
  "supplier_balance",
  "supplier_item",
  "document_number_setting",
  "print_setting",
  "email_setting",
  "email_template",
  "scale_barcode_format",
  "scale_export_template",
  "scale_label_template",
  "inventory_serial",
  "item_attribute",
  "item_attribute_value",
  "sales_invoice",
  "sales_invoice_line",
  "tenant",
]);

/**
 * @param {(key: string, values?: Record<string, string>) => string} t
 * @param {string | null | undefined} event
 */
export function getAuditEventLabel(t, event) {
  if (!event) return "\u2014";
  if (AUDIT_EVENT_VALUES.includes(event)) {
    return t(`event_${event}`);
  }
  return String(event);
}

/**
 * @param {(key: string, values?: Record<string, string>) => string} t
 * @param {string | null | undefined} type
 */
export function getAuditableTypeLabel(t, type) {
  if (!type) return "\u2014";
  if (AUDIT_AUDITABLE_TYPE_VALUES.includes(type)) {
    return t(`auditable_${type}`);
  }
  return String(type);
}
