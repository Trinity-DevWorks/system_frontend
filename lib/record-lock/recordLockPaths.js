/**
 * Drawer feature id → the record's API path (the same path its save uses), for edit locks.
 * A drawer not listed here simply takes no lock (view-only drawers, audit log…).
 */
export const RECORD_LOCK_PATHS = Object.freeze({
  brands: "brands",
  itemAttributes: "item-attributes",
  categories: "categories",
  vatGroups: "vat-groups",
  unitGroups: "unit-groups",
  unitOfMeasurements: "unit-of-measurements",
  warehouses: "warehouses",
  currencies: "currencies",
  paymentMethods: "payment-methods",
  paymentTerms: "payment-terms",
  salesmen: "salesmen",
  items: "items",
  customerGroups: "customer-groups",
  priceLists: "price-lists",
  landedCosts: "landed-costs",
  deliveryNotes: "delivery-notes",
  cashBankAccounts: "cash-bank-accounts",
  treasuryTransfers: "treasury-transfers",
  expenseVouchers: "expense-vouchers",
  recurringEntries: "recurring-templates",
  deferralSchedules: "deferral-schedules",
  budgets: "budgets",
  customers: "customers",
  salesQuotations: "sales-quotations",
  salesOrders: "sales-orders",
  salesInvoices: "sales-invoices",
  salesCreditNotes: "sales-credit-notes",
  customerReceipts: "customer-receipts",
  customerRefunds: "customer-refunds",
  supplierPayments: "supplier-payments",
  purchaseInvoices: "purchase-invoices",
  purchaseDebitNotes: "purchase-debit-notes",
  supplierRefunds: "supplier-refunds",
  accounts: "accounts",
  assetCategories: "fixed-asset-categories",
  scaleBarcodeFormats: "scale-barcode-formats",
  scaleExportTemplates: "scale-export-templates",
  scaleLabelTemplates: "scale-label-templates",
  fixedAssets: "fixed-assets",
  stockSerials: "stock/serials",
  priceChanges: "price-changes",
  journalEntries: "journal-entries",
  supplierGroups: "supplier-groups",
  suppliers: "suppliers",
  branches: "branches",
  users: "users",
  roles: "roles",
  stockAdjustmentReasons: "stock/adjustment-reasons",
  stockPurchaseOrders: "stock/purchase-orders",
  stockGoodsReceipts: "stock/goods-receipts",
  stockOpeningStocks: "stock/opening-stocks",
  stockAdjustments: "stock/adjustments",
  stockRevaluations: "stock/revaluations",
  stockProductions: "stock/productions",
  stockStockCounts: "stock/stock-counts",
  stockTransfers: "stock/transfers",
});

/**
 * @param {string | null | undefined} featureId
 * @param {string | number | null | undefined} recordId
 * @returns {string | null}
 */
export function recordLockPath(featureId, recordId) {
  if (!featureId || recordId == null || recordId === "") return null;
  const base = RECORD_LOCK_PATHS[/** @type {keyof typeof RECORD_LOCK_PATHS} */ (featureId)];
  return base ? `${base}/${recordId}` : null;
}
