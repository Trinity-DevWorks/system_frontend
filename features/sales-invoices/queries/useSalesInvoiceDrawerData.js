/**
 * Lookup queries and select options for the sales invoice drawer.
 */

import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";
import { isPersistedEntityId } from "@/lib/entityId";
import { rateFromPrimary } from "@/lib/currency/documentExchangeRate";
import {
  mergeLookupOptions,
  mapSalesInvoiceCustomerOption,
  salesInvoiceCodeLabel,
  salesInvoicePaymentMethodOption,
  salesInvoicePaymentTermOption,
  salesInvoiceSalesmanOption,
  salesInvoiceUomCodeLabel,
  salesInvoiceWarehouseCodeLabel,
} from "../utils/salesInvoiceDrawerUtils";
import { toId } from "@/shared/utils/id";
import { fetchItemInvoiceLineSetup } from "@/features/items/index";
import { fetchDocumentCustomer } from "@/features/customers/index";
import { fetchWarehouseNames } from "@/features/warehouses/index";
import { fetchCurrencyNames, fetchCurrencyPairRates } from "@/features/currencies/index";
import { fetchSalesInvoiceItemAvailability } from "../api/salesInvoices.api";
import { salesInvoiceItemAvailabilityQueryKey } from "./salesInvoicesQueryKeys";
import { useQuery } from "@tanstack/react-query";
import { Tag } from "antd";
import { useMemo } from "react";
import { WAREHOUSES_LIST_QUERY_KEY } from "@/features/warehouses";
import { CUSTOMERS_LIST_QUERY_KEY } from "@/features/customers";
import { CURRENCIES_LIST_QUERY_KEY } from "@/features/currencies";
import { itemInvoiceLineSetupQueryKey } from "@/features/items";
import { useCompanySettings } from "@/lib/company-settings";
import { fetchPaymentMethodNames } from "@/features/payment-methods/api/paymentMethods.api";

/**
 * @param {{
 *   open: boolean;
 *   t: (key: string) => string;
 *   customerId?: string | null;
 *   invoiceLookups?: Record<string, unknown> | null;
 * }} args
 */
export function useSalesInvoiceDrawerData({ open, t, customerId = null, invoiceLookups = null }) {
  const { settings } = useCompanySettings();
  const primaryCurrencyId = settings.primaryCurrencyId;

  const warehousesQuery = useQuery({
    queryKey: WAREHOUSES_LIST_QUERY_KEY,
    queryFn: fetchWarehouseNames,
    enabled: open,
    staleTime: QUERY_STALE_TIME.catalog,
  });

  const currenciesQuery = useQuery({
    queryKey: CURRENCIES_LIST_QUERY_KEY,
    queryFn: fetchCurrencyNames,
    enabled: open,
    staleTime: QUERY_STALE_TIME.catalog,
  });

  const pairRatesQuery = useQuery({
    queryKey: [...CURRENCIES_LIST_QUERY_KEY, "pair-rates"],
    queryFn: fetchCurrencyPairRates,
    enabled: open,
    staleTime: QUERY_STALE_TIME.catalog,
  });

  // `is_default` is the default of the branch the user is working in.
  const paymentMethodsQuery = useQuery({
    queryKey: ["tenant", "payment-methods", "names"],
    queryFn: () => fetchPaymentMethodNames(),
    enabled: open,
    staleTime: QUERY_STALE_TIME.catalog,
  });
  const branchDefaultMethod = useMemo(
    () => (Array.isArray(paymentMethodsQuery.data) ? paymentMethodsQuery.data : []).find((m) => m && m.is_default && m.is_active !== false) ?? null,
    [paymentMethodsQuery.data],
  );

  const customerDetailEnabled = open && isPersistedEntityId(customerId);
  const customerDetailQuery = useQuery({
    queryKey: [...CUSTOMERS_LIST_QUERY_KEY, customerId, "full"],
    queryFn: () => fetchDocumentCustomer(/** @type {string} */ (customerId)),
    enabled: customerDetailEnabled,
    staleTime: QUERY_STALE_TIME.default,
  });

  const warehouseOptions = useMemo(
    () =>
      (warehousesQuery.data ?? [])
        .filter((w) => w?.is_active !== false)
        .map((w) => {
          const code = salesInvoiceWarehouseCodeLabel(w);
          return {
            value: w.id,
            label: code || String(w.id),
            searchText: `${w.shortcut_name ?? ""} ${w.name ?? ""}`,
            is_default_sales: Boolean(w.is_default_sales),
            is_default: Boolean(w.is_default),
          };
        }),
    [warehousesQuery.data],
  );

  const defaultWarehouseId = useMemo(() => {
    const salesDefault = warehouseOptions.find((w) => w.is_default_sales);
    if (salesDefault) return salesDefault.value;
    const general = warehouseOptions.find((w) => w.is_default);
    return general?.value ?? warehouseOptions[0]?.value;
  }, [warehouseOptions]);

  const customerSeedOptions = useMemo(() => {
    const option = mapSalesInvoiceCustomerOption(
      /** @type {Record<string, unknown> | null} */ (customerDetailQuery.data ?? null),
    );
    return option ? [option] : [];
  }, [customerDetailQuery.data]);

  const currencyOptions = useMemo(
    () =>
      (currenciesQuery.data ?? [])
        .filter((c) => c?.is_active !== false)
        .map((c) => ({
          value: c.id,
          label: salesInvoiceCodeLabel(c.code, c.name) || String(c.id),
          searchText: `${c.code ?? ""} ${c.name ?? ""}`,
          is_primary: Boolean(c.is_primary),
        })),
    [currenciesQuery.data],
  );

  const customerDetail = customerDetailQuery.data ?? null;
  const customerLookupsPending = customerDetailEnabled && customerDetailQuery.isPending;

  const paymentMethodOptions = useMemo(
    () =>
      mergeLookupOptions(
        salesInvoicePaymentMethodOption(/** @type {Record<string, unknown> | null} */ (customerDetail?.payment_method)),
        salesInvoicePaymentMethodOption(/** @type {Record<string, unknown> | null} */ (invoiceLookups?.payment_method)),
        salesInvoicePaymentMethodOption(/** @type {Record<string, unknown> | null} */ (branchDefaultMethod)),
      ),
    [customerDetail?.payment_method, invoiceLookups?.payment_method, branchDefaultMethod],
  );

  // Customer has no method and the branch has no default: the user picks one from all active methods.
  const paymentMethodSelectable =
    customerDetailEnabled &&
    !customerLookupsPending &&
    customerDetail != null &&
    String(customerDetail.id) === String(customerId) &&
    customerDetail.payment_method_id == null &&
    branchDefaultMethod == null &&
    !paymentMethodsQuery.isPending;

  const allPaymentMethodOptions = useMemo(
    () =>
      mergeLookupOptions(
        salesInvoicePaymentMethodOption(/** @type {Record<string, unknown> | null} */ (invoiceLookups?.payment_method)),
        ...(Array.isArray(paymentMethodsQuery.data) ? paymentMethodsQuery.data : [])
          .filter((m) => m && m.is_active !== false)
          .map((m) => salesInvoicePaymentMethodOption(/** @type {Record<string, unknown>} */ (m))),
      ),
    [paymentMethodsQuery.data, invoiceLookups?.payment_method],
  );

  const paymentTermOptions = useMemo(
    () =>
      mergeLookupOptions(
        salesInvoicePaymentTermOption(/** @type {Record<string, unknown> | null} */ (customerDetail?.payment_term)),
        salesInvoicePaymentTermOption(/** @type {Record<string, unknown> | null} */ (invoiceLookups?.payment_term)),
      ),
    [customerDetail?.payment_term, invoiceLookups?.payment_term],
  );

  const salesmanOptions = useMemo(
    () =>
      mergeLookupOptions(
        salesInvoiceSalesmanOption(/** @type {Record<string, unknown> | null} */ (customerDetail?.salesman)),
        salesInvoiceSalesmanOption(/** @type {Record<string, unknown> | null} */ (invoiceLookups?.salesman)),
      ),
    [customerDetail?.salesman, invoiceLookups?.salesman],
  );

  /**
   * @param {number | null | undefined} currencyId
   */
  function rateFromPrimaryFor(currencyId) {
    return rateFromPrimary(pairRatesQuery.data ?? [], primaryCurrencyId, currencyId);
  }

  /**
   * @param {number | null | undefined} currencyId
   */
  function currencyCode(currencyId) {
    if (currencyId == null) return "";
    const row = (currenciesQuery.data ?? []).find((c) => toId(c.id) === toId(currencyId));
    return String(row?.code ?? row?.name ?? "");
  }

  /**
   * @param {number | null | undefined} currencyId
   */
  function currencySymbol(currencyId) {
    if (currencyId == null) return "";
    const row = (currenciesQuery.data ?? []).find((c) => toId(c.id) === toId(currencyId));
    return String(row?.symbol ?? "").trim();
  }

  return {
    warehouseOptions,
    defaultWarehouseId,
    customerSeedOptions,
    currencyOptions,
    paymentMethodOptions: paymentMethodSelectable ? allPaymentMethodOptions : paymentMethodOptions,
    paymentMethodSelectable,
    branchDefaultPaymentMethodId: branchDefaultMethod?.id != null ? toId(branchDefaultMethod.id) : undefined,
    paymentTermOptions,
    salesmanOptions,
    primaryCurrencyId,
    rateFromPrimary: rateFromPrimaryFor,
    currencyCode,
    currencySymbol,
    customerDetail,
    customerDetailPending: customerLookupsPending,
    warehousesPending: warehousesQuery.isPending,
    currenciesPending: currenciesQuery.isPending,
    paymentMethodsPending: customerLookupsPending,
    paymentTermsPending: customerLookupsPending,
    salesmenPending: customerLookupsPending,
  };
}

/**
 * @param {{ itemId?: string; t: (key: string) => string; enabled?: boolean }} args
 */
export function useSalesInvoiceLineUomOptions({ itemId, t, enabled = true }) {
  const itemReady = enabled && itemId != null && itemId !== "";

  const lineSetupQuery = useQuery({
    queryKey: itemInvoiceLineSetupQueryKey(itemId ?? ""),
    queryFn: () => fetchItemInvoiceLineSetup(itemId),
    enabled: itemReady,
    staleTime: QUERY_STALE_TIME.default,
  });

  const options = useMemo(() => {
    const rows = Array.isArray(lineSetupQuery.data?.item_uoms) ? lineSetupQuery.data.item_uoms : [];
    /** @type {{ value: number | string; label: import("react").ReactNode; searchText?: string; conversion_factor?: unknown; selling_price?: number | null; barcode?: string; is_base?: boolean; is_default_sale?: boolean }[]} */
    const result = [];
    for (const row of rows) {
      const codeLabel = salesInvoiceUomCodeLabel(row?.uom) || `UOM #${row?.id ?? ""}`;
      const isBase = Boolean(row.is_base);
      result.push({
        value: row.id,
        label: isBase ? (
          <span className="inline-flex items-center gap-1.5">
            <span>{codeLabel}</span>
            <Tag color="green" variant="filled" className="!m-0 !px-1.5 !py-0 text-[10px] leading-[16px]">
              {t("lineUomBaseBadge")}
            </Tag>
          </span>
        ) : (
          codeLabel
        ),
        searchText: `${row?.uom?.code ?? ""} ${row?.uom?.name ?? ""} ${isBase ? t("lineUomBaseBadge") : ""}`,
        conversion_factor: row.conversion_factor,
        selling_price: row.selling_price != null ? Number(row.selling_price) : null,
        barcode: typeof row.barcode === "string" ? row.barcode : "",
        is_base: isBase,
        is_default_sale: Boolean(row.is_default_sale),
      });
    }
    return result;
  }, [lineSetupQuery.data, t]);

  return {
    options,
    pending: lineSetupQuery.isLoading,
    rows: Array.isArray(lineSetupQuery.data?.item_uoms) ? lineSetupQuery.data.item_uoms : [],
  };
}

/**
 * @param {{ itemId?: string; enabled?: boolean }} args
 */
export function useSalesInvoiceItemAvailability({ itemId, enabled = true }) {
  const query = useQuery({
    queryKey: salesInvoiceItemAvailabilityQueryKey(itemId),
    queryFn: () => fetchSalesInvoiceItemAvailability(/** @type {string} */ (itemId)),
    enabled: enabled && isPersistedEntityId(itemId),
    staleTime: QUERY_STALE_TIME.ledger,
  });

  return {
    rows: query.data ?? [],
    pending: query.isLoading,
  };
}
