/**
 * Company operational settings (locale defaults + business flags).
 * Aligns with GET/PUT company-settings.
 */

import { isInventoryCostingMethod } from "@/lib/inventory-costing";
import { fetchCompanySettings } from "@/lib/api/companySettings";
import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { setTenantFormatSettings } from "@/lib/tenant-format-runtime";
import { toId } from "@/shared/utils/id";

/** @typedef {'en' | 'ar'} PreferredLanguage */
/** @typedef {'Y-m-d' | 'd/m/Y' | 'm/d/Y' | 'd-m-Y' | 'd.m.Y'} DateFormat */
/** @typedef {'comma_dot' | 'dot_comma' | 'space_dot' | 'space_comma'} NumberFormat */
/** @typedef {'half_up' | 'half_even' | 'up' | 'down'} PriceRoundingMode */
/** @typedef {'exclusive' | 'inclusive'} TaxPriceMode */
/** @typedef {'standard' | 'fifo' | 'moving_average' | 'actual'} InventoryCostingMethod */

/**
 * @typedef {object} CompanySettings
 * @property {number | null} id
 * @property {number | null} primaryCurrencyId
 * @property {string | null} primaryCurrencySymbol
 * @property {string | null} country
 * @property {PreferredLanguage} preferredLanguage
 * @property {string} timezone
 * @property {DateFormat} dateFormat
 * @property {NumberFormat} numberFormat
 * @property {boolean} taxEnabled
 * @property {TaxPriceMode} taxPriceMode
 * @property {boolean} allowNegativeStock
 * @property {InventoryCostingMethod} inventoryCostingMethod
 * @property {PriceRoundingMode} priceRoundingMode
 * @property {number} priceDecimalPlaces
 * @property {number} fiscalYearStartMonth
 * @property {boolean} autoDepreciation
 * @property {boolean} budgetWarningsEnabled
 * @property {"month" | "ytd"} budgetWarningScope
 */

/** @type {CompanySettings} */
export const DEFAULT_COMPANY_SETTINGS = {
  id: null,
  primaryCurrencyId: null,
  primaryCurrencySymbol: null,
  country: null,
  preferredLanguage: "en",
  timezone: "UTC",
  dateFormat: "Y-m-d",
  numberFormat: "comma_dot",
  taxEnabled: true,
  taxPriceMode: "exclusive",
  allowNegativeStock: false,
  inventoryCostingMethod: "moving_average",
  priceRoundingMode: "half_up",
  priceDecimalPlaces: 2,
  fiscalYearStartMonth: 1,
  autoDepreciation: false,
  budgetWarningsEnabled: true,
  budgetWarningScope: "month",
};

export function companySettingsQueryKey(hostname) {
  return ["tenant", "company-settings", hostname];
}

/** Other tabs listen for this key and refetch company settings. */
export const COMPANY_SETTINGS_SYNC_KEY = "tenant:company-settings:rev";

export function bumpCompanySettingsSync() {
  try {
    localStorage.setItem(COMPANY_SETTINGS_SYNC_KEY, String(Date.now()));
  } catch {
    /* private mode / blocked storage */
  }
}

/**
 * @param {unknown} payload
 * @returns {CompanySettings}
 */
export function normalizeCompanySettings(payload) {
  const raw =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? /** @type {Record<string, unknown>} */ (payload)
      : {};

  const preferredLanguage =
    raw.preferred_language === "ar" || raw.preferred_language === "en"
      ? raw.preferred_language
      : DEFAULT_COMPANY_SETTINGS.preferredLanguage;

  const dateFormat = isDateFormat(raw.date_format)
    ? raw.date_format
    : DEFAULT_COMPANY_SETTINGS.dateFormat;

  const numberFormat = isNumberFormat(raw.number_format)
    ? raw.number_format
    : DEFAULT_COMPANY_SETTINGS.numberFormat;

  const priceRoundingMode = isPriceRoundingMode(raw.price_rounding_mode)
    ? raw.price_rounding_mode
    : DEFAULT_COMPANY_SETTINGS.priceRoundingMode;

  const decimals = Number(raw.price_decimal_places);
  const priceDecimalPlaces =
    Number.isInteger(decimals) && decimals >= 0 && decimals <= 6
      ? decimals
      : DEFAULT_COMPANY_SETTINGS.priceDecimalPlaces;

  const timezone =
    typeof raw.timezone === "string" && raw.timezone.trim()
      ? raw.timezone.trim()
      : DEFAULT_COMPANY_SETTINGS.timezone;

  return {
    id: raw.id != null ? toId(raw.id) : null,
    primaryCurrencyId:
      raw.primary_currency_id != null ? toId(raw.primary_currency_id) : null,
    primaryCurrencySymbol: readPrimaryCurrencySymbol(raw.primary_currency),
    country:
      typeof raw.country === "string" && raw.country.trim()
        ? raw.country.trim().toUpperCase()
        : null,
    preferredLanguage,
    timezone,
    dateFormat,
    numberFormat,
    taxEnabled:
      raw.tax_enabled == null
        ? DEFAULT_COMPANY_SETTINGS.taxEnabled
        : Boolean(raw.tax_enabled),
    taxPriceMode: isTaxPriceMode(raw.tax_price_mode)
      ? raw.tax_price_mode
      : DEFAULT_COMPANY_SETTINGS.taxPriceMode,
    allowNegativeStock:
      raw.allow_negative_stock == null
        ? DEFAULT_COMPANY_SETTINGS.allowNegativeStock
        : Boolean(raw.allow_negative_stock),
    inventoryCostingMethod: isInventoryCostingMethod(raw.inventory_costing_method)
      ? raw.inventory_costing_method
      : DEFAULT_COMPANY_SETTINGS.inventoryCostingMethod,
    inventoryCostingMethodLocked: raw.inventory_costing_method_locked === true,
    priceRoundingMode,
    priceDecimalPlaces,
    fiscalYearStartMonth: (() => {
      const month = Number(raw.fiscal_year_start_month);
      return Number.isInteger(month) && month >= 1 && month <= 12
        ? month
        : DEFAULT_COMPANY_SETTINGS.fiscalYearStartMonth;
    })(),
    autoDepreciation: raw.auto_depreciation == null ? DEFAULT_COMPANY_SETTINGS.autoDepreciation : Boolean(raw.auto_depreciation),
    budgetWarningsEnabled: raw.budget_warnings_enabled == null ? DEFAULT_COMPANY_SETTINGS.budgetWarningsEnabled : Boolean(raw.budget_warnings_enabled),
    budgetWarningScope: raw.budget_warning_scope === "ytd" ? "ytd" : "month",
  };
}

/**
 * Fetch + cache company settings for the current host.
 * Syncs format runtime so table helpers read the latest values.
 */
export function useCompanySettings() {
  const queryClient = useQueryClient();
  const hostname =
    typeof window !== "undefined" ? window.location.hostname : "";

  const query = useQuery({
    queryKey: companySettingsQueryKey(hostname),
    queryFn: fetchCompanySettings,
    enabled: Boolean(hostname),
    staleTime: QUERY_STALE_TIME.infinite,
    refetchOnWindowFocus: "always",
    retry: 1,
  });

  const settings = useMemo(
    () =>
      query.data != null
        ? normalizeCompanySettings(query.data)
        : DEFAULT_COMPANY_SETTINGS,
    [query.data],
  );

  useEffect(() => {
    setTenantFormatSettings(settings);
  }, [settings]);

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== COMPANY_SETTINGS_SYNC_KEY) return;
      queryClient.invalidateQueries({ queryKey: ["tenant", "company-settings"] });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [queryClient]);

  return {
    settings,
    raw: query.data ?? null,
    isLoading: query.isPending && query.data == null,
    isError: query.isError,
    isReady: query.data != null,
    refetch: query.refetch,
  };
}

/**
 * @param {unknown} currency
 * @returns {string | null}
 */
function readPrimaryCurrencySymbol(currency) {
  if (!currency || typeof currency !== "object" || Array.isArray(currency)) return null;
  const symbol = /** @type {Record<string, unknown>} */ (currency).symbol;
  if (typeof symbol !== "string") return null;
  const trimmed = symbol.trim();
  return trimmed || null;
}

/** @param {unknown} value @returns {value is DateFormat} */
function isDateFormat(value) {
  return (
    value === "Y-m-d" ||
    value === "d/m/Y" ||
    value === "m/d/Y" ||
    value === "d-m-Y" ||
    value === "d.m.Y"
  );
}

/** @param {unknown} value @returns {value is NumberFormat} */
function isNumberFormat(value) {
  return (
    value === "comma_dot" ||
    value === "dot_comma" ||
    value === "space_dot" ||
    value === "space_comma"
  );
}

/** @param {unknown} value @returns {value is PriceRoundingMode} */
function isPriceRoundingMode(value) {
  return (
    value === "half_up" ||
    value === "half_even" ||
    value === "up" ||
    value === "down"
  );
}

/** @param {unknown} value @returns {value is TaxPriceMode} */
function isTaxPriceMode(value) {
  return value === "exclusive" || value === "inclusive";
}

/**
 * Catalog prices already include VAT. False when tax is off, regardless of mode.
 *
 * @param {CompanySettings | null | undefined} settings
 */
export function tenantPricesIncludeTax(settings) {
  return Boolean(settings?.taxEnabled) && settings?.taxPriceMode === "inclusive";
}
