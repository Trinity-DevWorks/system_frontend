export const ACCOUNT_TYPE_VALUES = ["asset", "liability", "equity", "revenue", "expense"];

export const NORMAL_BALANCE_VALUES = ["debit", "credit"];

export const JOURNAL_STATUS_VALUES = ["draft", "posted", "reversed"];

export const JOURNAL_SOURCE_TYPES = [
  "manual",
  "sales_invoice",
  "customer_receipt",
  "goods_receipt",
  "purchase_invoice",
  "supplier_payment",
  "stock_adjustment",
  "stock_revaluation",
  "stock_count",
  "stock_transfer_closure",
  "opening_stock",
  "production",
  "cash_bank_opening_balance",
  "vat_settlement",
  "year_end_close",
  "sales_credit_note",
  "delivery_note",
  "customer_refund",
  "purchase_debit_note",
  "supplier_refund",
  "treasury_transfer",
  "expense_voucher",
  "deferral_recognition",
  "landed_cost",
  "stock_transfer",
  "stock_transfer_receipt",
  "customer_cheque",
  "customer_cheque_bounce",
  "fixed_asset",
  "fixed_asset_disposal",
];

/**
 * Drawer record id for a journal source. Recognition entries store
 * "{scheduleId}:{lineNo}" and the schedule drawer wants the schedule id.
 * @param {unknown} sourceType
 * @param {unknown} sourceId
 */
export function sourceDocumentRecordId(sourceType, sourceId) {
  const id = sourceId == null ? "" : String(sourceId);
  if (sourceType === "deferral_recognition") return id.split(":")[0] || null;
  return id || null;
}

/** Source type → FEATURES id whose drawer shows the document. */
export const SOURCE_DOCUMENT_FEATURE = {
  sales_invoice: "salesInvoices",
  customer_receipt: "customerReceipts",
  goods_receipt: "stockGoodsReceipts",
  purchase_invoice: "purchaseInvoices",
  supplier_payment: "supplierPayments",
  stock_adjustment: "stockAdjustments",
  stock_revaluation: "stockRevaluations",
  landed_cost: "landedCosts",
  stock_count: "stockStockCounts",
  opening_stock: "stockOpeningStocks",
  production: "stockProductions",
  sales_credit_note: "salesCreditNotes",
  delivery_note: "deliveryNotes",
  customer_refund: "customerRefunds",
  purchase_debit_note: "purchaseDebitNotes",
  supplier_refund: "supplierRefunds",
  treasury_transfer: "treasuryTransfers",
  expense_voucher: "expenseVouchers",
  deferral_recognition: "deferralSchedules",
  stock_transfer: "stockTransfers",
  cash_bank_opening_balance: "cashBankAccounts",
};

/** @param {unknown} status */
export function journalStatusTagColor(status) {
  if (status === "posted") return "green";
  if (status === "reversed") return "red";
  return "default";
}

/** Amounts in 1/10000 so sums of decimal strings stay exact. */
export function amountUnits(value) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.round(n * 10000) : 0;
}

/** @param {number} units */
export function unitsToAmount(units) {
  return units / 10000;
}

/**
 * English UI always uses `name`. Arabic UI uses `name_ar` when it is filled.
 *
 * @param {Record<string, unknown> | null | undefined} account
 * @param {string} [locale]
 */
export function accountDisplayName(account, locale = "en") {
  if (locale === "ar") {
    const arabic = String(account?.name_ar ?? account?.account_name_ar ?? "").trim();
    if (arabic) return arabic;
  }
  const english = account?.name ?? account?.account_name;
  return english == null ? "" : String(english);
}

/**
 * @param {Record<string, unknown> | null | undefined} account
 * @param {string} [locale]
 */
export function accountLabel(account, locale = "en") {
  const code = account?.code ?? account?.account_code;
  return [code, accountDisplayName(account, locale)].filter(Boolean).join(" — ");
}
