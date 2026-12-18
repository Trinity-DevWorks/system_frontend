/**
 * The one place a feature announces itself to the application shell.
 *
 * Before this file the same four facts — path, tenant module, RBAC resource and
 * sidebar placement — were written out separately in `shell/sidebar/main-nav.js`,
 * `lib/permissions.js` and `lib/tenant-modules.js`, so a new feature meant four
 * edits that could silently drift apart. Everything those
 * files need is now derived from `NAV_SECTIONS` + `FEATURES`.
 *
 * Adding a feature:
 *   1. Create `features/<id>/` and the `app/[locale]/main/<path>/page.js` stub.
 *   2. Add one entry below.
 *
 * This module is deliberately plain data: no JSX, no React, no `lib/` imports, so
 * it can be loaded by tooling as well as by the shell. Icons are stored as
 * component references and rendered by the consumer.
 */

import {
  CloudServerOutlined,
  CloudSyncOutlined,
  FileProtectOutlined,
  ToolOutlined,
  ContainerOutlined,
  PrinterOutlined,
  TagOutlined,
  CloudUploadOutlined,
  MailOutlined,
  AlertOutlined,
  AccountBookOutlined,
  ApartmentOutlined,
  AppstoreOutlined,
  AuditOutlined,
  CarOutlined,
  NumberOutlined,
  WalletOutlined,
  SyncOutlined,
  ScheduleOutlined,
  InteractionOutlined,
  BankOutlined,
  BarChartOutlined,
  BellOutlined,
  BookOutlined,
  CalculatorOutlined,
  BarcodeOutlined,
  CalendarOutlined,
  CheckSquareOutlined,
  ClusterOutlined,
  ControlOutlined,
  CreditCardOutlined,
  CrownOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  DeploymentUnitOutlined,
  DollarOutlined,
  DollarCircleOutlined,
  DiffOutlined,
  AreaChartOutlined,
  FallOutlined,
  SlidersOutlined,
  DropboxOutlined,
  ExperimentOutlined,
  FieldTimeOutlined,
  FundProjectionScreenOutlined,
  AimOutlined,
  FileDoneOutlined,
  FileSearchOutlined,
  FileTextOutlined,
  FundOutlined,
  GoldOutlined,
  RiseOutlined,
  HourglassOutlined,
  LineChartOutlined,
  PieChartOutlined,
  ClockCircleOutlined,
  RollbackOutlined,
  FlagOutlined,
  FormOutlined,
  HistoryOutlined,
  IdcardOutlined,
  InboxOutlined,
  KeyOutlined,
  LinkOutlined,
  LockOutlined,
  PartitionOutlined,
  PercentageOutlined,
  ProfileOutlined,
  RetweetOutlined,
  SafetyCertificateOutlined,
  DeleteOutlined,
  SettingOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  SolutionOutlined,
  SwapOutlined,
  TagsOutlined,
  TeamOutlined,
  TrademarkOutlined,
  UsergroupAddOutlined,
  UserOutlined,
} from "@ant-design/icons";

/** Always available; never gated away by entitlements. */
export const CORE_MODULE = "core";

/** Business reports also need the module whose data they show (e.g. sales). */
export const REPORTS_MODULE = "reports";

/**
 * Rail entries, in the order they appear in the sidebar.
 *
 * `leaf: true` marks a section that navigates directly instead of opening a page
 * panel. `matchPath` is a path the section owns but which is not a leaf of its
 * own (both `/main/stock` and `/main/settings` only redirect); `routeKey` names
 * it in `ROUTES`.
 *
 * @typedef {{
 *   id: string;
 *   labelKey: string;
 *   icon: import("react").ComponentType;
 *   leaf?: boolean;
 *   placement?: "footer";
 *   matchPath?: string;
 *   routeKey?: string;
 *   module?: string | string[];
 *   permission?: string;
 * }} NavSection
 * @type {ReadonlyArray<NavSection>}
 */
export const NAV_SECTIONS = [
  { id: "overview", labelKey: "navOverview", icon: DashboardOutlined, leaf: true },
  { id: "master-data", labelKey: "navMasterData", icon: DatabaseOutlined },
  {
    id: "inventory",
    labelKey: "navInventory",
    icon: DropboxOutlined,
    matchPath: "/main/stock",
    routeKey: "stock",
    module: "inventory",
    permission: "stock",
  },
  { id: "sales", labelKey: "navSales", icon: ShoppingCartOutlined },
  { id: "purchasing", labelKey: "navPurchasing", icon: ShoppingOutlined },
  { id: "accounting", labelKey: "navAccounting", icon: AuditOutlined },
  { id: "reports", labelKey: "navReports", icon: PieChartOutlined },
  { id: "administration", labelKey: "navAdministration", icon: SafetyCertificateOutlined },
  {
    id: "settings",
    labelKey: "navSettings",
    icon: SettingOutlined,
    placement: "footer",
    matchPath: "/main/settings",
    module: CORE_MODULE,
  },
];

/**
 * Every navigable feature page, in sidebar order within its section.
 *
 * @typedef {{
 *   id: string;                 key in `ROUTES`
 *   path: string;               router.push target, and the prefix route gating matches on
 *   section: string;            NAV_SECTIONS id
 *   labelKey?: string;          Shell translation key; omit for pages outside the sidebar
 *   icon?: import("react").ComponentType;
 *   groupKey?: string;          sub-heading inside the section panel
 *   module?: string | string[]; tenant entitlement code(s) (config/modules.php); a list must all be entitled
 *   permission?: string;        RBAC resource_key (config/rbac.php)
 *   gateNav?: boolean;          false = route guard enforces `permission`, sidebar does not
 *   nav?: boolean;              false = routable but never listed in the sidebar
 * }} FeatureEntry
 * @type {ReadonlyArray<FeatureEntry>}
 */
export const FEATURES = [
  { id: "overview", path: "/main/overview", section: "overview", labelKey: "navOverview", icon: DashboardOutlined, module: CORE_MODULE },

  { id: "brands", path: "/main/brands", section: "master-data", labelKey: "navBrands", icon: TrademarkOutlined, module: "master_data", permission: "brands" },
  { id: "categories", path: "/main/categories", section: "master-data", labelKey: "navCategories", icon: TagsOutlined, module: "master_data", permission: "categories" },
  { id: "vatGroups", path: "/main/vat-groups", section: "master-data", labelKey: "navVatGroups", icon: PercentageOutlined, module: "master_data", permission: "vat_groups" },
  { id: "unitGroups", path: "/main/unit-groups", section: "master-data", labelKey: "navUnitGroups", icon: DeploymentUnitOutlined, module: "inventory", permission: "unit_groups" },
  { id: "unitOfMeasurements", path: "/main/unit-of-measurements", section: "master-data", labelKey: "navUnitOfMeasurements", icon: CalculatorOutlined, module: "inventory", permission: "unit_of_measurements" },
  { id: "warehouses", path: "/main/warehouses", section: "master-data", labelKey: "navWarehouses", icon: ShopOutlined, module: "inventory", permission: "warehouses" },
  { id: "currencies", path: "/main/currencies", section: "master-data", labelKey: "navCurrencies", icon: DollarOutlined, module: "master_data", permission: "currencies" },
  { id: "paymentMethods", path: "/main/payment-methods", section: "master-data", labelKey: "navPaymentMethods", icon: CreditCardOutlined, module: "master_data", permission: "payment_methods" },
  { id: "paymentTerms", path: "/main/payment-terms", section: "master-data", labelKey: "navPaymentTerms", icon: FieldTimeOutlined, module: "master_data", permission: "payment_terms" },
  { id: "salesmen", path: "/main/salesmen", section: "master-data", labelKey: "navSalesmen", icon: IdcardOutlined, module: "sales", permission: "salesmen" },

  { id: "items", path: "/main/items", section: "inventory", labelKey: "navItems", icon: AppstoreOutlined, groupKey: "navGroupCatalog", module: "inventory", permission: "items" },
  { id: "priceChanges", path: "/main/price-changes", section: "inventory", labelKey: "navPriceChanges", icon: DiffOutlined, groupKey: "navGroupCatalog", module: "inventory", permission: "price_changes" },
  { id: "scaleExport", path: "/main/scale-export", section: "inventory", labelKey: "navScaleExport", icon: CloudUploadOutlined, groupKey: "navGroupCatalog", module: "inventory", permission: "scale_exports" },
  { id: "printScaleLabels", path: "/main/scale-labels", section: "inventory", labelKey: "navPrintScaleLabels", icon: PrinterOutlined, groupKey: "navGroupCatalog", module: "inventory", permission: "scale_labels" },
  { id: "itemAttributes", path: "/main/item-attributes", section: "inventory", labelKey: "navItemAttributes", icon: TagsOutlined, groupKey: "navGroupCatalog", module: "inventory", permission: "item_attributes" },
  { id: "stockAdjustmentReasons", path: "/main/stock/adjustment-reasons", section: "inventory", labelKey: "navAdjustmentReasons", icon: FlagOutlined, groupKey: "navGroupCatalog", module: "inventory", permission: "stock" },
  { id: "stockBalances", path: "/main/stock/balances", section: "inventory", labelKey: "navStockBalances", icon: InboxOutlined, groupKey: "navGroupStockLevels", module: "inventory", permission: "stock" },
  { id: "stockPurchasingAlerts", path: "/main/stock/purchasing-alerts", section: "inventory", labelKey: "navPurchasingAlerts", icon: AlertOutlined, groupKey: "navGroupStockLevels", module: "inventory", permission: "stock" },
  { id: "stockMovements", path: "/main/stock/movements", section: "inventory", labelKey: "navStockMovements", icon: SwapOutlined, groupKey: "navGroupStockLevels", module: "inventory", permission: "stock" },
  { id: "stockLots", path: "/main/stock/lots", section: "inventory", labelKey: "navLots", icon: CalendarOutlined, groupKey: "navGroupStockLevels", module: "inventory", permission: "stock" },
  { id: "stockSerials", path: "/main/stock/serials", section: "inventory", labelKey: "navSerialNumbers", icon: BarcodeOutlined, groupKey: "navGroupStockLevels", module: "inventory", permission: "stock" },
  { id: "stockPurchaseOrders", path: "/main/stock/purchase-orders", section: "inventory", labelKey: "navPurchaseOrders", icon: FileTextOutlined, groupKey: "navGroupDocuments", module: "inventory", permission: "stock" },
  { id: "stockGoodsReceipts", path: "/main/stock/goods-receipts", section: "inventory", labelKey: "navGoodsReceipts", icon: DropboxOutlined, groupKey: "navGroupDocuments", module: "inventory", permission: "stock" },
  { id: "stockOpeningStocks", path: "/main/stock/opening-stocks", section: "inventory", labelKey: "navOpeningStock", icon: DatabaseOutlined, groupKey: "navGroupDocuments", module: "inventory", permission: "stock" },
  { id: "stockAdjustments", path: "/main/stock/adjustments", section: "inventory", labelKey: "navStockAdjustments", icon: FormOutlined, groupKey: "navGroupDocuments", module: "inventory", permission: "stock" },
  { id: "stockRevaluations", path: "/main/stock/revaluations", section: "inventory", labelKey: "navStockRevaluations", icon: RiseOutlined, groupKey: "navGroupDocuments", module: "inventory", permission: "stock" },
  { id: "stockProductions", path: "/main/stock/productions", section: "inventory", labelKey: "navProductions", icon: ExperimentOutlined, groupKey: "navGroupDocuments", module: "inventory", permission: "stock" },
  { id: "stockStockCounts", path: "/main/stock/stock-counts", section: "inventory", labelKey: "navStockCounts", icon: CheckSquareOutlined, groupKey: "navGroupDocuments", module: "inventory", permission: "stock" },
  { id: "stockTransfers", path: "/main/stock/transfers", section: "inventory", labelKey: "navStockTransfers", icon: RetweetOutlined, groupKey: "navGroupDocuments", module: "inventory", permission: "stock" },

  { id: "salesQuotations", path: "/main/sales-quotations", section: "sales", labelKey: "navSalesQuotations", icon: FileTextOutlined, module: "sales", permission: "sales_quotations" },
  { id: "salesOrders", path: "/main/sales-orders", section: "sales", labelKey: "navSalesOrders", icon: AuditOutlined, module: "sales", permission: "sales_orders" },
  { id: "deliveryNotes", path: "/main/delivery-notes", section: "sales", labelKey: "navDeliveryNotes", icon: CarOutlined, module: "sales", permission: "delivery_notes" },
  { id: "salesInvoices", path: "/main/sales-invoices", section: "sales", labelKey: "navSalesInvoices", icon: FileDoneOutlined, module: "sales", permission: "sales_invoices" },
  { id: "salesCreditNotes", path: "/main/sales-credit-notes", section: "sales", labelKey: "navSalesCreditNotes", icon: RollbackOutlined, module: "sales", permission: "sales_credit_notes" },
  { id: "customerReceipts", path: "/main/customer-receipts", section: "sales", labelKey: "navCustomerReceipts", icon: DollarOutlined, module: "sales", permission: "customer_receipts" },
  { id: "customerCheques", path: "/main/customer-cheques", section: "sales", labelKey: "navCustomerCheques", icon: CreditCardOutlined, module: "sales", permission: "customer_cheques" },
  { id: "customerRefunds", path: "/main/customer-refunds", section: "sales", labelKey: "navCustomerRefunds", icon: SwapOutlined, module: "sales", permission: "customer_refunds" },
  { id: "priceLists", path: "/main/price-lists", section: "sales", labelKey: "navPriceLists", icon: TagsOutlined, module: "sales", permission: "price_lists" },
  { id: "customerGroups", path: "/main/customer-groups", section: "sales", labelKey: "navCustomerGroups", icon: UsergroupAddOutlined, module: "sales", permission: "customer_groups" },
  { id: "customers", path: "/main/customers", section: "sales", labelKey: "navCustomers", icon: UserOutlined, module: "sales", permission: "customers" },
  { id: "customerLedger", path: "/main/customer-ledger", section: "sales", labelKey: "navCustomerLedger", icon: FileSearchOutlined, module: "sales", permission: "customers" },

  { id: "supplierGroups", path: "/main/supplier-groups", section: "purchasing", labelKey: "navSupplierGroups", icon: ClusterOutlined, module: "purchasing", permission: "supplier_groups" },
  { id: "suppliers", path: "/main/suppliers", section: "purchasing", labelKey: "navSuppliers", icon: SolutionOutlined, module: "purchasing", permission: "suppliers" },
  { id: "supplierLedger", path: "/main/supplier-ledger", section: "purchasing", labelKey: "navSupplierLedger", icon: FileSearchOutlined, module: "purchasing", permission: "suppliers" },
  { id: "purchaseInvoices", path: "/main/purchase-invoices", section: "purchasing", labelKey: "navPurchaseInvoices", icon: FileDoneOutlined, module: "purchasing", permission: "purchase_invoices" },
  { id: "landedCosts", path: "/main/landed-costs", section: "purchasing", labelKey: "navLandedCosts", icon: ContainerOutlined, module: "purchasing", permission: "landed_costs" },
  { id: "purchaseDebitNotes", path: "/main/purchase-debit-notes", section: "purchasing", labelKey: "navPurchaseDebitNotes", icon: RollbackOutlined, module: "purchasing", permission: "purchase_debit_notes" },
  { id: "supplierPayments", path: "/main/supplier-payments", section: "purchasing", labelKey: "navSupplierPayments", icon: AccountBookOutlined, module: "purchasing", permission: "supplier_payments" },
  { id: "supplierRefunds", path: "/main/supplier-refunds", section: "purchasing", labelKey: "navSupplierRefunds", icon: SwapOutlined, module: "purchasing", permission: "supplier_refunds" },

  { id: "accounts", path: "/main/accounting/accounts", section: "accounting", groupKey: "navGroupBookkeeping", labelKey: "navChartOfAccounts", icon: PartitionOutlined, module: "accounting", permission: "accounts" },
  { id: "journalEntries", path: "/main/accounting/journal-entries", section: "accounting", groupKey: "navGroupBookkeeping", labelKey: "navJournalEntries", icon: BookOutlined, module: "accounting", permission: "journal_entries" },
  { id: "recurringEntries", path: "/main/accounting/recurring-entries", section: "accounting", groupKey: "navGroupBookkeeping", labelKey: "navRecurringEntries", icon: SyncOutlined, module: "accounting", permission: "recurring_entries" },
  { id: "fiscalYears", path: "/main/accounting/fiscal-years", section: "accounting", groupKey: "navGroupBookkeeping", labelKey: "navFiscalYears", icon: CalendarOutlined, module: "accounting", permission: "accounting_periods" },
  { id: "currencyRevaluation", path: "/main/accounting/currency-revaluation", section: "accounting", groupKey: "navGroupBookkeeping", labelKey: "navCurrencyRevaluation", icon: SwapOutlined, module: "accounting", permission: "currency_revaluations" },
  { id: "cashBankAccounts", path: "/main/cash-bank-accounts", section: "accounting", groupKey: "navGroupCashBank", labelKey: "navCashBankAccounts", icon: BankOutlined, module: "accounting", permission: "cash_bank_accounts" },
  { id: "treasuryTransfers", path: "/main/treasury-transfers", section: "accounting", groupKey: "navGroupCashBank", labelKey: "navTreasuryTransfers", icon: InteractionOutlined, module: "accounting", permission: "treasury_transfers" },
  { id: "expenseVouchers", path: "/main/expense-vouchers", section: "accounting", groupKey: "navGroupCashBank", labelKey: "navExpenseVouchers", icon: WalletOutlined, module: "accounting", permission: "expense_vouchers" },
  { id: "deferralSchedules", path: "/main/accounting/deferral-schedules", section: "accounting", groupKey: "navGroupDeferrals", labelKey: "navDeferralSchedules", icon: ScheduleOutlined, module: "accounting", permission: "deferral_schedules" },
  { id: "deferralBalances", path: "/main/accounting/deferral-balances", section: "accounting", groupKey: "navGroupDeferrals", labelKey: "navDeferralBalances", icon: PieChartOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "fixedAssets", path: "/main/accounting/fixed-assets", section: "accounting", groupKey: "navGroupFixedAssets", labelKey: "navFixedAssets", icon: CarOutlined, module: "accounting", permission: "fixed_assets" },
  { id: "depreciationRun", path: "/main/accounting/depreciation", section: "accounting", groupKey: "navGroupFixedAssets", labelKey: "navDepreciationRun", icon: CalendarOutlined, module: "accounting", permission: "depreciation_runs" },
  { id: "fixedAssetRegister", path: "/main/accounting/fixed-asset-register", section: "accounting", groupKey: "navGroupFixedAssets", labelKey: "navFixedAssetRegister", icon: ProfileOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "depreciationSchedule", path: "/main/accounting/depreciation-schedule", section: "accounting", groupKey: "navGroupFixedAssets", labelKey: "navDepreciationSchedule", icon: FieldTimeOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "depreciationByPeriod", path: "/main/accounting/depreciation-by-period", section: "accounting", groupKey: "navGroupFixedAssets", labelKey: "navDepreciationByPeriod", icon: BarChartOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "budgets", path: "/main/accounting/budgets", section: "accounting", groupKey: "navGroupBudgets", labelKey: "navBudgets", icon: FundProjectionScreenOutlined, module: "accounting", permission: "budgets" },
  { id: "budgetVsActual", path: "/main/accounting/budget-vs-actual", section: "accounting", groupKey: "navGroupBudgets", labelKey: "navBudgetVsActual", icon: AimOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "trialBalance", path: "/main/accounting/trial-balance", section: "accounting", groupKey: "navGroupFinancialReports", labelKey: "navTrialBalance", icon: BarChartOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "incomeStatement", path: "/main/accounting/income-statement", section: "accounting", groupKey: "navGroupFinancialReports", labelKey: "navIncomeStatement", icon: FileTextOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "balanceSheet", path: "/main/accounting/balance-sheet", section: "accounting", groupKey: "navGroupFinancialReports", labelKey: "navBalanceSheet", icon: CalculatorOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "cashFlow", path: "/main/accounting/cash-flow", section: "accounting", groupKey: "navGroupFinancialReports", labelKey: "navCashFlow", icon: FundOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "generalLedger", path: "/main/accounting/general-ledger", section: "accounting", groupKey: "navGroupFinancialReports", labelKey: "navGeneralLedger", icon: ProfileOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "accountLedger", path: "/main/accounting/account-ledger", section: "accounting", groupKey: "navGroupFinancialReports", labelKey: "navAccountLedger", icon: ProfileOutlined, module: "accounting", permission: "accounting_reports" },
  { id: "vatReport", path: "/main/accounting/vat-report", section: "accounting", groupKey: "navGroupFinancialReports", labelKey: "navVatReport", icon: PercentageOutlined, module: "accounting", permission: "accounting_reports" },

  { id: "salesByPeriod", path: "/main/reports/sales-by-period", section: "reports", groupKey: "navGroupSales", labelKey: "navSalesByPeriod", icon: LineChartOutlined, module: [REPORTS_MODULE, "sales"], permission: "business_reports" },
  { id: "salesAnalysis", path: "/main/reports/sales-analysis", section: "reports", groupKey: "navGroupSales", labelKey: "navSalesAnalysis", icon: BarChartOutlined, module: [REPORTS_MODULE, "sales"], permission: "business_reports" },
  { id: "salesProfitability", path: "/main/reports/sales-profitability", section: "reports", groupKey: "navGroupSales", labelKey: "navSalesProfitability", icon: RiseOutlined, module: [REPORTS_MODULE, "sales"], permission: "business_reports" },
  { id: "belowCost", path: "/main/reports/below-cost", section: "reports", groupKey: "navGroupSales", labelKey: "navBelowCost", icon: FallOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "customerAging", path: "/main/reports/customer-aging", section: "reports", groupKey: "navGroupSales", labelKey: "navCustomerAging", icon: ClockCircleOutlined, module: [REPORTS_MODULE, "sales"], permission: "business_reports" },
  { id: "purchasesByPeriod", path: "/main/reports/purchases-by-period", section: "reports", groupKey: "navGroupPurchases", labelKey: "navPurchasesByPeriod", icon: FundOutlined, module: [REPORTS_MODULE, "purchasing"], permission: "business_reports" },
  { id: "purchasePriceHistory", path: "/main/reports/purchase-price-history", section: "reports", groupKey: "navGroupPurchases", labelKey: "navPurchasePriceHistory", icon: DollarCircleOutlined, module: [REPORTS_MODULE, "purchasing"], permission: "business_reports" },
  { id: "supplierAging", path: "/main/reports/supplier-aging", section: "reports", groupKey: "navGroupPurchases", labelKey: "navSupplierAging", icon: HourglassOutlined, module: [REPORTS_MODULE, "purchasing"], permission: "business_reports" },
  { id: "stockValuation", path: "/main/reports/stock-valuation", section: "reports", groupKey: "navGroupInventory", labelKey: "navStockValuation", icon: GoldOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "itemMovement", path: "/main/reports/item-movement", section: "reports", groupKey: "navGroupInventory", labelKey: "navItemMovement", icon: SwapOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "negativeStock", path: "/main/reports/negative-stock", section: "reports", groupKey: "navGroupInventory", labelKey: "navNegativeStock", icon: AlertOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "deadStock", path: "/main/reports/dead-stock", section: "reports", groupKey: "navGroupInventory", labelKey: "navDeadStock", icon: ClockCircleOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "lotExpiry", path: "/main/reports/lot-expiry", section: "reports", groupKey: "navGroupInventory", labelKey: "navLotExpiry", icon: AlertOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "serialsInStock", path: "/main/reports/serials-in-stock", section: "reports", groupKey: "navGroupInventory", labelKey: "navSerialsInStock", icon: BarcodeOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "serialsSold", path: "/main/reports/serials-sold", section: "reports", groupKey: "navGroupInventory", labelKey: "navSerialsSold", icon: ShoppingCartOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "warrantyExpiring", path: "/main/reports/warranty-expiring", section: "reports", groupKey: "navGroupInventory", labelKey: "navWarrantyExpiring", icon: SafetyCertificateOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "wasteReport", path: "/main/reports/waste", section: "reports", groupKey: "navGroupInventory", labelKey: "navWaste", icon: DeleteOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "priceHistoryReport", path: "/main/reports/price-history", section: "reports", groupKey: "navGroupPrices", labelKey: "navPriceHistory", icon: AreaChartOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },
  { id: "priceChangesReport", path: "/main/reports/price-changes", section: "reports", groupKey: "navGroupPrices", labelKey: "navPriceChangesReport", icon: SlidersOutlined, module: [REPORTS_MODULE, "inventory"], permission: "business_reports" },

  { id: "branches", path: "/main/branches", section: "administration", labelKey: "navBranches", icon: ApartmentOutlined, module: CORE_MODULE, permission: "branches" },
  { id: "users", path: "/main/users", section: "administration", labelKey: "navUsers", icon: TeamOutlined, module: CORE_MODULE, permission: "users" },
  { id: "roles", path: "/main/roles", section: "administration", labelKey: "navRoles", icon: KeyOutlined, module: CORE_MODULE, permission: "roles" },
  { id: "permissions", path: "/main/permissions", section: "administration", labelKey: "navPermissions", icon: LockOutlined, module: CORE_MODULE, permission: "permissions" },
  { id: "auditLog", path: "/main/audit-log", section: "administration", labelKey: "navAuditLog", icon: HistoryOutlined, module: CORE_MODULE, permission: "audits" },

  { id: "settingsCompanyProfile", path: "/main/settings/company-profile", section: "settings", labelKey: "navCompanyProfile", icon: BankOutlined, groupKey: "settingsCompanyGroup", module: CORE_MODULE, permission: "company_profile" },
  { id: "settingsCompanySettings", path: "/main/settings/company-settings", section: "settings", labelKey: "navCompanySettings", icon: ControlOutlined, groupKey: "settingsCompanyGroup", module: CORE_MODULE, permission: "company_settings" },
  { id: "settingsDocumentNumbering", path: "/main/settings/document-numbering", section: "settings", labelKey: "navDocumentNumbering", icon: NumberOutlined, groupKey: "settingsCompanyGroup", module: CORE_MODULE, permission: "document_numbering" },
  { id: "settingsPrint", path: "/main/settings/print-settings", section: "settings", labelKey: "navPrintSettings", icon: PrinterOutlined, groupKey: "settingsCompanyGroup", module: CORE_MODULE, permission: "print_settings" },
  { id: "settingsEmail", path: "/main/settings/email", section: "settings", labelKey: "navEmailSettings", icon: MailOutlined, groupKey: "settingsCompanyGroup", module: CORE_MODULE, permission: "email_settings" },
  { id: "settingsSubscription", path: "/main/settings/subscription", section: "settings", labelKey: "navSubscription", icon: CrownOutlined, groupKey: "settingsCompanyGroup", module: CORE_MODULE, permission: "subscription" },
  // Shop servers only (local install): the cloud has no licence file.
  { id: "settingsLicence", path: "/main/settings/licence", section: "settings", labelKey: "navLicence", icon: FileProtectOutlined, groupKey: "settingsCompanyGroup", module: CORE_MODULE, permission: "company_settings", localInstallOnly: true },
  // The cloud of a company with shop servers: what shops added while offline, waiting for review.
  // The cloud: each shop PC and whether its live link is up (online / offline).
  { id: "settingsShopServers", path: "/main/settings/shop-servers", section: "settings", labelKey: "navShopServers", icon: CloudServerOutlined, groupKey: "settingsCompanyGroup", module: CORE_MODULE, permission: "company_settings", syncHubOnly: true },
  { id: "settingsShopAdditions", path: "/main/settings/shop-additions", section: "settings", labelKey: "navShopAdditions", icon: CloudSyncOutlined, groupKey: "settingsCompanyGroup", module: CORE_MODULE, permission: "company_settings", syncHubOnly: true },
  { id: "scaleBarcodeFormats", path: "/main/settings/scale-barcodes", section: "settings", labelKey: "navScaleBarcodes", icon: BarcodeOutlined, groupKey: "settingsInventoryGroup", module: "inventory", permission: "scale_barcode_formats" },
  { id: "scaleExportTemplates", path: "/main/settings/scale-export-templates", section: "settings", labelKey: "navScaleExportTemplates", icon: FileTextOutlined, groupKey: "settingsInventoryGroup", module: "inventory", permission: "scale_barcode_formats" },
  { id: "scaleLabelTemplates", path: "/main/settings/scale-label-templates", section: "settings", labelKey: "navScaleLabelTemplates", icon: TagOutlined, groupKey: "settingsInventoryGroup", module: "inventory", permission: "scale_barcode_formats" },
  { id: "settingsAccountMappings", path: "/main/settings/account-mappings", section: "settings", labelKey: "navAccountMappings", icon: LinkOutlined, groupKey: "settingsAccountingGroup", module: "accounting", permission: "account_mappings" },
  { id: "assetCategories", path: "/main/settings/asset-categories", section: "settings", labelKey: "navAssetCategories", icon: ToolOutlined, groupKey: "settingsAccountingGroup", module: "accounting", permission: "fixed_asset_categories" },
  { id: "settingsPreferences", path: "/main/settings/preferences", section: "settings", labelKey: "navPreferences", icon: BellOutlined, groupKey: "settingsUserGroup", module: CORE_MODULE },

  // Reached from the header (avatar menu, notification bell) rather than the rail.
  { id: "profile", path: "/main/profile", section: "administration", nav: false, module: CORE_MODULE },
  { id: "notifications", path: "/main/notifications", section: "administration", nav: false },
];

/** `ROUTES.items === "/main/items"`. Section match paths are included. */
export const ROUTES = Object.freeze(
  Object.fromEntries([
    ...FEATURES.map((f) => [f.id, f.path]),
    ...NAV_SECTIONS.filter((s) => s.matchPath).map((s) => [s.routeKey ?? s.id, s.matchPath]),
  ]),
);

/** Every path that carries gating metadata, longest-prefix candidates included. */
function gatedPaths() {
  return [
    ...NAV_SECTIONS.filter((s) => s.matchPath).map((s) => ({
      prefix: /** @type {string} */ (s.matchPath),
      module: s.module,
      permission: s.permission,
    })),
    ...FEATURES.map((f) => ({ prefix: f.path, module: f.module, permission: f.permission })),
  ];
}

/**
 * Longest matching prefix wins, so `/main/stock/movements` resolves through its
 * own entry rather than the `/main/stock` section.
 *
 * @param {string} pathname Locale-stripped path
 * @param {"module" | "permission"} field
 * @returns {string | null}
 */
function resolveByPrefix(pathname, field) {
  if (!pathname || typeof pathname !== "string") return null;

  let best = null;
  let bestLength = -1;
  for (const rule of gatedPaths()) {
    const value = rule[field];
    if (!value) continue;
    if (pathname !== rule.prefix && !pathname.startsWith(`${rule.prefix}/`)) continue;
    if (rule.prefix.length > bestLength) {
      bestLength = rule.prefix.length;
      best = value;
    }
  }
  return best;
}

/**
 * @param {string} pathname Locale-stripped path (e.g. /main/items)
 * @returns {string | null} Module code, or null if ungated
 */
export function moduleForPath(pathname) {
  return resolveByPrefix(pathname, "module");
}

/**
 * @param {string} pathname Locale-stripped path
 * @returns {string | null} RBAC resource_key, or null if ungated
 */
export function permissionResourceForPath(pathname) {
  return resolveByPrefix(pathname, "permission");
}

/**
 * Longest matching FEATURES.path wins (same rule as module/permission gating).
 *
 * @param {string} pathname Locale-stripped path
 * @returns {FeatureEntry | null}
 */
export function featureForPath(pathname) {
  if (!pathname || typeof pathname !== "string") return null;

  let best = /** @type {FeatureEntry | null} */ (null);
  let bestLength = -1;
  for (const feature of FEATURES) {
    if (pathname !== feature.path && !pathname.startsWith(`${feature.path}/`)) continue;
    if (feature.path.length > bestLength) {
      bestLength = feature.path.length;
      best = feature;
    }
  }
  return best;
}

/**
 * @param {string | null | undefined} id FEATURES id
 * @returns {FeatureEntry | null}
 */
export function featureById(id) {
  if (!id || typeof id !== "string") return null;
  return FEATURES.find((f) => f.id === id) ?? null;
}
