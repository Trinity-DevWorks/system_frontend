"use client";

import { useListPrices } from "@/features/price-lists/hooks/useListPrices";
import { useDocumentTaxMode } from "@/features/sales-documents/hooks/useDocumentTaxMode";
import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";

import ResourceCrudDrawer from "@/shared/components/resource-drawer/ResourceCrudDrawer";
import { SALES_INVOICE_DETAIL_QUERY_PREFIX } from "../../queries/salesInvoicesQueryKeys";
import { normalizeEntityId } from "@/lib/entityId";
import { useResourceAccess } from "@/lib/permissions";
import { useCreateDiscardBaseline } from "@/shared/components/resource-drawer/useCreateDiscardBaseline";
import { useResourceDrawerCloseFlow } from "@/shared/components/resource-drawer/useResourceDrawerCloseFlow";
import { closeConfirmOnError } from "@/lib/drawer/closeConfirmOnError";
import { useGlobalDrawer } from "@/lib/drawer/GlobalDrawerContext";
import { downloadSalesInvoicePdf, fetchSalesInvoice } from "../../api/salesInvoices.api";
import { useSendDocumentEmail } from "@/features/document-email/hooks/useSendDocumentEmail";
import { useDocumentPdfDownload } from "@/shared/hooks/useDocumentPdfDownload";
import { isDocumentPdfPrintable } from "@/shared/utils/documentPdf";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invalidateTenantListQueries } from "@/lib/tables/tenantListCache";
import { CUSTOMERS_LIST_QUERY_KEY } from "@/features/customers";
import { App, Button, Form } from "antd";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  useSalesInvoiceDrawerKeyboard,
} from "./salesInvoiceDrawerKeyboard";
import { toId } from "@/shared/utils/id";
import { isSalesInvoiceDraft, salesInvoiceHasCreditableBalance } from "../../utils/salesInvoiceStatuses";
import SalesInvoiceDrawerFooter from "./SalesInvoiceDrawerFooter";
import SalesInvoiceDrawerForm from "./SalesInvoiceDrawerForm";
import SalesInvoiceDrawerHeaderMeta from "./SalesInvoiceDrawerHeaderMeta";
import SalesInvoiceLineEditor from "./SalesInvoiceLineEditor";
import SalesInvoiceTotals from "./SalesInvoiceTotals";
import SalesInvoicePayments from "./SalesInvoicePayments";
import { getActiveBranchId } from "@/lib/active-branch";
import SalesInvoicePaymentModal from "./SalesInvoicePaymentModal";
import { rememberRecentSelectorOption } from "@/lib/recentSelectorOptions";
import {
  areSalesInvoiceLinesDirty,
  canAddSalesInvoiceLine,
  canSaveSalesInvoiceDraft,
  getEmptySalesInvoiceLine,
  getSalesInvoiceDefaults,
  isSalesInvoiceHeaderDirtyVsBaseline,
  isSalesInvoiceLineEmpty,
  mapAddressSnapshot,
  mapSalesInvoiceCustomerOption,
  mapSalesInvoiceLinesFromApi,
  mapSalesInvoiceRecordToForm,
  suggestedDueOn,
  customerAddressSelectOptions,
} from "../../utils/salesInvoiceDrawerUtils";
import {
  customerIsExemptOnDate,
  previewInvoiceTotals,
} from "../../utils/salesInvoiceTax";
import { headerDiscountPreview } from "@/features/sales-documents/utils/headerDiscount";
import { useDiscountApproval } from "@/features/sales-documents/components/useDiscountApproval";
import { useSalesInvoiceDrawerData } from "../../queries/useSalesInvoiceDrawerData";
import { useSalesInvoiceDrawerMutations } from "../../queries/useSalesInvoiceDrawerMutations";
import { tenantPricesIncludeTax, useCompanySettings } from "@/lib/company-settings";
import { withConfirmKeyboard } from "@/shared/components/resource-drawer/useDrawerSubmitShortcut";
import { SALES_INVOICE_CUSTOMER_RECENT_KIND } from "../../api/salesInvoiceSelectors.api";
import LinePriceRateBanner from "@/shared/components/lines-grid/LinePriceRateBanner";
import { formatExchangeRate } from "@/shared/components/lines-grid/LinePriceInput";
import {
  lineAtRate,
  lineAwaitsRateUpdate,
  manualLineAtOtherRate,
  positiveRate,
} from "@/lib/currency/documentExchangeRate";

/**
 * @param {{
 *   open: boolean;
 *   mode: "create" | "edit" | "view";
 *   invoiceId: string | null;
 *   tableSeedRecord?: Record<string, unknown> | null;
 *   createSeed?: { header?: Record<string, unknown>; lines?: Array<Record<string, unknown>> } | null;
 *   onClose: () => void;
 *   onCreated?: (record: Record<string, unknown>) => void;
 * }} props
 */
export default function SalesInvoiceDrawer({
  open,
  mode,
  invoiceId,
  tableSeedRecord = null,
  createSeed = null,
  onClose,
  onCreated,
}) {
  const t = useTranslations("SalesInvoices");
  const tApiErrors = useTranslations("ApiErrors");
  const { message, modal, notification } = App.useApp();
  const access = useResourceAccess("sales_invoices");
  const receiptAccess = useResourceAccess("customer_receipts");
  const creditNoteAccess = useResourceAccess("sales_credit_notes");
  const customerAccess = useResourceAccess("customers");
  const { openDrawer, openStackedDrawer } = useGlobalDrawer();
  const itemAccess = useResourceAccess("items");
  const queryClient = useQueryClient();
  const { settings } = useCompanySettings();
  const [form] = Form.useForm();

  const [lines, setLines] = useState(() => [getEmptySalesInvoiceLine()]);
  const [linesBaseline, setLinesBaseline] = useState(() => [getEmptySalesInvoiceLine()]);
  const [headerBaseline, setHeaderBaseline] = useState(() => getSalesInvoiceDefaults());
  const [loadedStatus, setLoadedStatus] = useState(/** @type {string | null} */ (null));
  const [loadedNumber, setLoadedNumber] = useState(/** @type {string | null} */ (null));
  const [loadedOrder, setLoadedOrder] = useState(/** @type {{ id: string; order_number: string } | null} */ (null));
  const [loadedPostedBy, setLoadedPostedBy] = useState(/** @type {unknown} */ (null));
  const [loadedPostedAt, setLoadedPostedAt] = useState(/** @type {string | null} */ (null));
  const [totals, setTotals] = useState(/** @type {Record<string, unknown> | null} */ (null));

  const dueOnAutoRef = useRef(true);
  const applyingDueOnRef = useRef(false);
  const prevCustomerIdRef = useRef(/** @type {unknown} */ (undefined));
  const hydrateCustomerRef = useRef(true);
  const loadedDetailVersionRef = useRef(0);
  const postedHoldRef = useRef(false);
  const keyboardRootRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const linesRef = useRef(lines);
  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  const defaults = useMemo(() => {
    void open;
    return getSalesInvoiceDefaults();
  }, [open]);

  const detailEnabled = open && (mode === "edit" || mode === "view") && invoiceId != null;
  const fetchRemoteDetail = detailEnabled;

  const detailQuery = useQuery({
    queryKey: [...SALES_INVOICE_DETAIL_QUERY_PREFIX, invoiceId],
    queryFn: () => fetchSalesInvoice(/** @type {string} */ (invoiceId)),
    enabled: detailEnabled,
    staleTime: QUERY_STALE_TIME.default,
  });

  const applyTotals = useCallback((record) => {
    if (!record || typeof record !== "object") {
      setTotals(null);
      return;
    }
    setTotals({
      subtotal: record.subtotal,
      discount_total: record.discount_total,
      tax_total: record.tax_total,
      grand_total: record.grand_total,
      paid_total: record.paid_total,
      credited_total: record.credited_total,
      net_to_pay: record.net_to_pay,
    });
  }, []);

  const syncBaselinesFromRecord = useCallback(
    (record) => {
      if (!record || typeof record !== "object") return;
      const mappedLines = mapSalesInvoiceLinesFromApi(
        /** @type {Array<Record<string, unknown>>} */ (record.lines),
        record.exchange_rate,
      );
      const nextLines = mappedLines.length > 0 ? mappedLines : [getEmptySalesInvoiceLine()];
      setLines(nextLines);
      setLinesBaseline(nextLines);
      const mappedHeader = mapSalesInvoiceRecordToForm(record);
      setHeaderBaseline(mappedHeader);
      const nextStatus = typeof record.status === "string" ? record.status : null;
      if (nextStatus === "posted") postedHoldRef.current = true;
      setLoadedStatus(nextStatus);
      setLoadedNumber(typeof record.invoice_number === "string" ? record.invoice_number : null);
      setLoadedOrder(
        record.sales_order && typeof record.sales_order === "object" && record.sales_order.id != null
          ? { id: String(record.sales_order.id), order_number: String(record.sales_order.order_number ?? "") }
          : null,
      );
      setLoadedPostedBy(record.posted_by ?? null);
      setLoadedPostedAt(typeof record.posted_at === "string" ? record.posted_at : null);
      applyTotals(record);
      form.setFieldsValue(mappedHeader);
      prevCustomerIdRef.current = record.customer_id;
      hydrateCustomerRef.current = false;
      dueOnAutoRef.current = false;
    },
    [form, applyTotals],
  );

  const resetCreateDraftState = useCallback(() => {
    form.resetFields();
    form.setFieldsValue(defaults);
    const initialLines = [getEmptySalesInvoiceLine()];
    setLines(initialLines);
    setLinesBaseline(initialLines);
    setHeaderBaseline(defaults);
    postedHoldRef.current = false;
    setLoadedStatus("draft");
    setLoadedNumber(null);
    setLoadedOrder(null);
    setLoadedPostedBy(null);
    setLoadedPostedAt(null);
    setTotals(null);
    loadedDetailVersionRef.current = 0;
    dueOnAutoRef.current = true;
    hydrateCustomerRef.current = true;
    prevCustomerIdRef.current = undefined;
  }, [form, defaults]);

  const syncDrawerOnOpen = useCallback(() => {
    if (!open) {
      postedHoldRef.current = false;
      return;
    }
    dueOnAutoRef.current = mode === "create";
    hydrateCustomerRef.current = true;
    if (mode === "create") {
      if (postedHoldRef.current) return;
      resetCreateDraftState();
      if (createSeed && typeof createSeed === "object") {
        const header = createSeed.header ?? {};
        form.setFieldsValue({ ...defaults, ...header });
        const seededLines =
          Array.isArray(createSeed.lines) && createSeed.lines.length > 0
            ? createSeed.lines
            : [getEmptySalesInvoiceLine()];
        setLines(seededLines);
        setLinesBaseline([getEmptySalesInvoiceLine()]);
        setHeaderBaseline(defaults);
        prevCustomerIdRef.current = header.customer_id;
        hydrateCustomerRef.current = false;
      }
      return;
    }

    if (tableSeedRecord && typeof tableSeedRecord === "object") {
      setLoadedStatus(typeof tableSeedRecord.status === "string" ? tableSeedRecord.status : null);
      setLoadedNumber(typeof tableSeedRecord.invoice_number === "string" ? tableSeedRecord.invoice_number : null);
      setLoadedOrder(
        tableSeedRecord.sales_order && typeof tableSeedRecord.sales_order === "object" && tableSeedRecord.sales_order.id != null
          ? { id: String(tableSeedRecord.sales_order.id), order_number: String(tableSeedRecord.sales_order.order_number ?? "") }
          : null,
      );
      setLoadedPostedBy(tableSeedRecord.posted_by ?? null);
      setLoadedPostedAt(typeof tableSeedRecord.posted_at === "string" ? tableSeedRecord.posted_at : null);
      applyTotals(tableSeedRecord);
    }
  }, [open, mode, tableSeedRecord, createSeed, resetCreateDraftState, form, defaults, applyTotals]);

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the draft when the drawer opens
    syncDrawerOnOpen();
  }, [syncDrawerOnOpen]);

  useEffect(() => {
    if (!open || mode === "create" || !detailQuery.isSuccess || !detailQuery.data) return;
    const version = detailQuery.dataUpdatedAt;
    if (loadedDetailVersionRef.current === version) return;
    loadedDetailVersionRef.current = version;
    syncBaselinesFromRecord(/** @type {Record<string, unknown>} */ (detailQuery.data));
  }, [open, mode, detailQuery.isSuccess, detailQuery.data, detailQuery.dataUpdatedAt, syncBaselinesFromRecord]);

  const effectiveStatus =
    loadedStatus ??
    (typeof tableSeedRecord?.status === "string" ? tableSeedRecord.status : "draft");
  const readOnly = mode === "view" || !isSalesInvoiceDraft(effectiveStatus) || (mode === "edit" && !access.canEdit);
  // Opening invoices (old balances) are managed from the customer: no reverse or print here.
  const isOpeningInvoice = Boolean((detailQuery.data ?? tableSeedRecord)?.is_opening);

  const formValuesWatch = Form.useWatch([], form);
  const customerId = formValuesWatch?.customer_id ?? null;
  const customerReady = customerId != null && customerId !== "";
  const currencyId = formValuesWatch?.currency_id ?? null;
  const warehouseId = formValuesWatch?.warehouse_id ?? null;

  const invoiceLookups = useMemo(() => {
    const record = detailQuery.data ?? tableSeedRecord;
    if (!record || typeof record !== "object") return null;
    return {
      salesman: record.salesman ?? null,
      payment_method: record.payment_method ?? null,
      payment_term: record.payment_term ?? null,
    };
  }, [detailQuery.data, tableSeedRecord]);

  const drawerData = useSalesInvoiceDrawerData({
    open,
    t,
    customerId,
    invoiceLookups,
  });

  useEffect(() => {
    if (!open || readOnly || mode !== "create") return;
    if (form.getFieldValue("warehouse_id") != null) return;
    if (drawerData.defaultWarehouseId == null) return;
    form.setFieldsValue({ warehouse_id: drawerData.defaultWarehouseId });
  }, [open, readOnly, mode, drawerData.defaultWarehouseId, form]);

  useEffect(() => {
    if (!open || readOnly || mode !== "create") return;
    if (form.getFieldValue("currency_id") != null) return;
    if (drawerData.primaryCurrencyId == null) return;
    form.setFieldsValue({ currency_id: drawerData.primaryCurrencyId, exchange_rate: 1 });
  }, [open, readOnly, mode, drawerData.primaryCurrencyId, form]);

  useEffect(() => {
    if (!open || readOnly) return;

    if (hydrateCustomerRef.current) {
      hydrateCustomerRef.current = false;
      prevCustomerIdRef.current = customerId;
      return;
    }

    if (prevCustomerIdRef.current === customerId) return;

    if (customerId == null) {
      prevCustomerIdRef.current = null;
      form.setFieldsValue({
        salesman_id: undefined,
        payment_method_id: undefined,
        payment_terms_id: undefined,
        billing_address_id: undefined,
        shipping_address_id: undefined,
        billing_address: mapAddressSnapshot(null),
        shipping_address: mapAddressSnapshot(null),
      });
      return;
    }

    if (drawerData.customerDetailPending) return;
    const customer = drawerData.customerDetail;
    if (!customer || String(customer.id) !== String(customerId)) return;

    const addresses = Array.isArray(customer.addresses) ? customer.addresses : [];
    const billing =
      addresses.find((row) => row.address_type === "billing" && row.is_default) ??
      addresses.find((row) => row.address_type === "billing");
    const shipping =
      addresses.find((row) => row.address_type === "shipping" && row.is_default) ??
      addresses.find((row) => row.address_type === "shipping");

    const previousCustomerId = prevCustomerIdRef.current;
    prevCustomerIdRef.current = customerId;
    dueOnAutoRef.current = true;
    form.setFieldsValue({
      salesman_id: customer.salesman_id ?? undefined,
      // The customer's own method, else the branch default.
      payment_method_id: customer.payment_method_id ?? drawerData.branchDefaultPaymentMethodId,
      payment_terms_id: customer.payment_terms_id ?? undefined,
      billing_address_id: billing?.id != null ? toId(billing.id) : undefined,
      shipping_address_id: shipping?.id != null ? toId(shipping.id) : undefined,
      billing_address: mapAddressSnapshot(billing),
      shipping_address: mapAddressSnapshot(shipping),
    });

    const hadPreviousCustomer = previousCustomerId != null && previousCustomerId !== "";
    const hasItemLines = linesRef.current.some(
      (line) => line.item_id != null && String(line.item_id).trim() !== "",
    );
    if (!hadPreviousCustomer || !hasItemLines) return;
    if (String(previousCustomerId) === String(customerId)) return;

    modal.confirm(
      withConfirmKeyboard({
        title: t("customerChangeLinesTitle"),
        content: t("customerChangeLinesContent"),
        okText: t("customerChangeLinesOk"),
        cancelText: t("customerChangeLinesKeep"),
        onOk: () => {
          setLines((prev) =>
            prev.map((line) =>
              line.item_id != null && String(line.item_id).trim() !== ""
                ? {
                    ...line,
                    discount_percent: 0,
                    tax_rate: undefined,
                    line_total: undefined,
                    catalogReloadKey: (line.catalogReloadKey ?? 0) + 1,
                  }
                : line,
            ),
          );
        },
      }),
    );
  }, [open, customerId, drawerData.customerDetail, drawerData.customerDetailPending, drawerData.branchDefaultPaymentMethodId, form, readOnly, modal, t]);

  // New invoice: when the chosen customer has no payment method, use the branch default (also once it loads late).
  useEffect(() => {
    if (!open || readOnly || mode !== "create" || customerId == null) return;
    const fallback = drawerData.branchDefaultPaymentMethodId;
    if (fallback == null || form.getFieldValue("payment_method_id") != null) return;
    const customer = drawerData.customerDetail;
    if (drawerData.customerDetailPending || !customer || String(customer.id) !== String(customerId)) return;
    if (customer.payment_method_id != null) return;
    form.setFieldValue("payment_method_id", fallback);
  }, [open, readOnly, mode, customerId, drawerData.branchDefaultPaymentMethodId, drawerData.customerDetail, drawerData.customerDetailPending, form]);

  const exchangeRateLocked =
    currencyId == null ||
    drawerData.primaryCurrencyId == null ||
    toId(currencyId) === toId(drawerData.primaryCurrencyId);

  const headerRate = exchangeRateLocked ? 1 : positiveRate(formValuesWatch?.exchange_rate);
  const primaryCode = drawerData.currencyCode(drawerData.primaryCurrencyId);
  const documentCurrencyCode = drawerData.currencyCode(currencyId);
  const documentCurrencySymbol = drawerData.currencySymbol(currencyId);
  const linePricing = useMemo(
    () => ({
      rate: headerRate,
      foreign: !exchangeRateLocked,
      primaryCode,
      currencyCode: documentCurrencyCode,
      symbol: documentCurrencySymbol,
    }),
    [headerRate, exchangeRateLocked, primaryCode, documentCurrencyCode, documentCurrencySymbol],
  );
  const documentIncludesTax = useDocumentTaxMode({
    record: mode === "create" ? null : (detailQuery.data ?? null),
    customerId,
    currencyId,
    date: formValuesWatch?.invoice_date ?? null,
    settings,
  });
  useListPrices({
    lines,
    setLines,
    customerId,
    currencyId,
    exchangeRate: headerRate,
    date: formValuesWatch?.invoice_date ?? null,
    enabled: !readOnly && customerReady,
    pricesIncludeTax: documentIncludesTax,
    companyIncludesTax: tenantPricesIncludeTax(settings),
  });
  const exchangeRateHelp = exchangeRateLocked
    ? undefined
    : t("fieldExchangeRateHelp", {
        primary: primaryCode,
        rate: headerRate != null ? formatExchangeRate(headerRate) : "?",
        currency: documentCurrencyCode,
      });
  const linesAwaitingRate = useMemo(
    () => lines.filter((line) => lineAwaitsRateUpdate(line, headerRate)).length,
    [lines, headerRate],
  );
  const manualLinesAtOtherRate = useMemo(
    () => lines.filter((line) => manualLineAtOtherRate(line, headerRate)).length,
    [lines, headerRate],
  );
  const updateLinePrices = useCallback(() => {
    if (headerRate == null) return;
    setLines((prev) =>
      prev.map((line) =>
        lineAwaitsRateUpdate(line, headerRate) ? lineAtRate(line, headerRate, settings.priceDecimalPlaces) : line,
      ),
    );
  }, [headerRate, settings.priceDecimalPlaces]);

  useEffect(() => {
    if (readOnly || currencyId == null) return;
    if (exchangeRateLocked) {
      if (Number(form.getFieldValue("exchange_rate")) !== 1) {
        form.setFieldsValue({ exchange_rate: 1 });
      }
      return;
    }
    const current = form.getFieldValue("exchange_rate");
    if (current != null && Number(current) > 0 && Number(current) !== 1) return;
    const rate = drawerData.rateFromPrimary(currencyId);
    if (rate != null && rate > 0) {
      form.setFieldsValue({ exchange_rate: rate });
    }
  }, [currencyId, drawerData, exchangeRateLocked, form, readOnly]);

  const paymentTermDueDays = useMemo(() => {
    const termId = formValuesWatch?.payment_terms_id;
    const term = drawerData.paymentTermOptions.find((row) => Number(row.value) === toId(termId));
    return term?.due_days ?? 0;
  }, [drawerData.paymentTermOptions, formValuesWatch?.payment_terms_id]);

  useEffect(() => {
    if (readOnly || !dueOnAutoRef.current) return;
    const next = suggestedDueOn(formValuesWatch?.invoice_date, paymentTermDueDays);
    if (String(form.getFieldValue("due_on") ?? "") === next) return;
    applyingDueOnRef.current = true;
    form.setFieldsValue({ due_on: next });
    applyingDueOnRef.current = false;
  }, [form, formValuesWatch?.invoice_date, paymentTermDueDays, readOnly]);

  const { isCreateDirty } = useCreateDiscardBaseline({
    open,
    mode,
    form,
    defaults,
    isCreateDirtyVsBaseline: (instance, baseline) =>
      isSalesInvoiceHeaderDirtyVsBaseline(instance, {
        ...baseline,
        warehouse_id: baseline.warehouse_id ?? drawerData.defaultWarehouseId,
        currency_id: baseline.currency_id ?? drawerData.primaryCurrencyId,
        exchange_rate: baseline.exchange_rate ?? 1,
      }),
  });

  const isLinesDirty = useMemo(
    () => areSalesInvoiceLinesDirty(lines, linesBaseline),
    [lines, linesBaseline],
  );

  const isHeaderDirty = useMemo(() => {
    if (mode === "create") return isCreateDirty();
    return isSalesInvoiceHeaderDirtyVsBaseline(form, headerBaseline);
  }, [mode, isCreateDirty, form, headerBaseline]);

  const shouldConfirmDiscard = useCallback(() => {
    if (readOnly) return false;
    if (mode === "create") return isCreateDirty() || isLinesDirty;
    return isHeaderDirty || isLinesDirty;
  }, [readOnly, mode, isCreateDirty, isLinesDirty, isHeaderDirty]);

  const handleDrawerClose = useCallback(() => {
    onClose();
  }, [onClose]);

  const { forceClose, requestClose } = useResourceDrawerCloseFlow({
    readOnly,
    modal,
    t,
    onClose: handleDrawerClose,
    shouldConfirmDiscard,
  });

  const syncBaselinesFromRecordAndBump = useCallback(
    (record) => {
      syncBaselinesFromRecord(record);
      loadedDetailVersionRef.current = Date.now();
    },
    [syncBaselinesFromRecord],
  );

  const handleCreated = useCallback(
    (record) => {
      syncBaselinesFromRecordAndBump(record);
      onCreated?.(record);
    },
    [onCreated, syncBaselinesFromRecordAndBump],
  );

  const onCustomerCreated = useCallback(
    (record) => {
      const id = record?.id;
      if (id == null || id === "") return;
      form.setFieldValue("customer_id", id);
      const recent = mapSalesInvoiceCustomerOption(
        /** @type {Record<string, unknown>} */ (record),
      );
      if (recent) rememberRecentSelectorOption(SALES_INVOICE_CUSTOMER_RECENT_KIND, recent);
      invalidateTenantListQueries(queryClient, CUSTOMERS_LIST_QUERY_KEY);
    },
    [form, queryClient],
  );

  const { saveMutation, postMutation, recordPaymentMutation, reverseMutation, deleteMutation, submitting } = useSalesInvoiceDrawerMutations({
    form,
    message,
    notification,
    t,
    tApiErrors,
    invoiceId,
    lines,
    onCreated: handleCreated,
    onSaved: syncBaselinesFromRecordAndBump,
    onPosted: syncBaselinesFromRecordAndBump,
    onReversed: syncBaselinesFromRecordAndBump,
    onDeleted: forceClose,
    onClose: forceClose,
  });

  const currentValues = useMemo(
    () => ({
      customer_id: formValuesWatch?.customer_id,
      warehouse_id: formValuesWatch?.warehouse_id,
      invoice_date: formValuesWatch?.invoice_date,
    }),
    [formValuesWatch],
  );

  const canSubmitRequired = useMemo(
    () => canSaveSalesInvoiceDraft(currentValues, lines),
    [currentValues, lines],
  );

  const canAddLine = useMemo(() => canAddSalesInvoiceLine(lines), [lines]);

  const taxContext = useMemo(() => {
    const customerExempt = customerIsExemptOnDate(
      drawerData.customerDetail,
      formValuesWatch?.invoice_date,
    );
    return {
      taxEnabled: Boolean(settings.taxEnabled),
      pricesIncludeTax: documentIncludesTax,
      customerExempt,
      settings,
    };
  }, [drawerData.customerDetail, formValuesWatch?.invoice_date, settings, documentIncludesTax]);

  const headerDiscountType = formValuesWatch?.header_discount_type;
  const headerDiscountValue = formValuesWatch?.header_discount_value;
  const liveTotals = useMemo(
    () =>
      previewInvoiceTotals({
        lines,
        itemsById: new Map(
          lines
            .filter((line) => line.item_id != null && line.item_id !== "")
            .map((line) => [
              String(line.item_id),
              {
                vat_percentage: line.vat_percentage,
                track_inventory: line.track_inventory,
                track_lots: line.track_lots,
                track_serials: line.track_serials,
              },
            ]),
        ),
        adjustment: formValuesWatch?.adjustment ?? 0,
        headerDiscount: headerDiscountPreview({ header_discount_type: headerDiscountType, header_discount_value: headerDiscountValue }),
        taxEnabled: taxContext.taxEnabled,
        pricesIncludeTax: taxContext.pricesIncludeTax,
        customerExempt: taxContext.customerExempt,
        settings,
      }),
    [
      lines,
      formValuesWatch?.adjustment,
      headerDiscountType,
      headerDiscountValue,
      taxContext,
      settings,
    ],
  );

  const displayTotals = readOnly && totals ? totals : liveTotals;

  const billingAddressOptions = useMemo(
    () =>
      customerAddressSelectOptions(
        /** @type {Array<Record<string, unknown>>} */ (drawerData.customerDetail?.addresses ?? []),
        "billing",
        /** @type {Record<string, unknown> | null} */ (formValuesWatch?.billing_address ?? headerBaseline.billing_address),
      ),
    [drawerData.customerDetail?.addresses, formValuesWatch?.billing_address, headerBaseline.billing_address],
  );
  const shippingAddressOptions = useMemo(
    () =>
      customerAddressSelectOptions(
        /** @type {Array<Record<string, unknown>>} */ (drawerData.customerDetail?.addresses ?? []),
        "shipping",
        /** @type {Record<string, unknown> | null} */ (formValuesWatch?.shipping_address ?? headerBaseline.shipping_address),
      ),
    [drawerData.customerDetail?.addresses, formValuesWatch?.shipping_address, headerBaseline.shipping_address],
  );

  const handleSave = useCallback(() => {
    form
      .validateFields()
      .then((values) => saveMutation.mutate({ values }))
      .catch(() => {});
  }, [form, saveMutation]);

  const { withApproval, approvalModal } = useDiscountApproval();
  // Post and "Record payment" both open the payment modal; Post sends the invoice and its payments together.
  const [paymentModal, setPaymentModal] = useState(
    /** @type {null | { mode: "post" | "record"; values?: Record<string, unknown>; requestId?: string }} */ (null),
  );
  // A saved draft with changes not saved yet: Post saves them and posts in the same call, after asking.
  const confirmUnsavedThenPost = useCallback(
    (proceed) => {
      const dirty = invoiceId != null && (isLinesDirty || isSalesInvoiceHeaderDirtyVsBaseline(form, headerBaseline));
      if (!dirty) {
        proceed();
        return;
      }
      modal.confirm(
        withConfirmKeyboard({
          title: t("postUnsavedTitle"),
          content: t("postUnsavedContent"),
          okText: t("postUnsavedOk"),
          onOk: proceed,
        }),
      );
    },
    [invoiceId, isLinesDirty, form, headerBaseline, modal, t],
  );
  // One id per post attempt: a double click or a retried request posts the invoice once.
  const newPostRequestId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
  const handlePost = useCallback(() => {
    form
      .validateFields()
      .then((values) => confirmUnsavedThenPost(() => setPaymentModal({ mode: "post", values, requestId: newPostRequestId() })))
      .catch(() => {});
  }, [form, confirmUnsavedThenPost]);
  // Post without the payment window: the whole invoice stays on account.
  const handleQuickPost = useCallback(() => {
    form
      .validateFields()
      .then((values) =>
        confirmUnsavedThenPost(() => {
          const requestId = newPostRequestId();
          withApproval((discountApproval) =>
            postMutation.mutateAsync({ values, payments: [], keepExtraAsCredit: false, discountApproval, requestId }),
          ).catch(() => {});
        }),
      )
      .catch(() => {});
  }, [form, withApproval, postMutation, confirmUnsavedThenPost]);
  const handleRecordPayment = useCallback(() => setPaymentModal({ mode: "record" }), []);
  const handlePaymentSubmit = useCallback(
    (body) => {
      if (!paymentModal) return;
      const run =
        paymentModal.mode === "post"
          ? withApproval((discountApproval) =>
              postMutation.mutateAsync({
                values: paymentModal.values,
                payments: body.payments,
                keepExtraAsCredit: body.keep_extra_as_credit,
                discountApproval,
                requestId: paymentModal.requestId,
              }),
            )
          : recordPaymentMutation.mutateAsync(body);
      // Errors are shown by the mutation; the modal stays open so the user can fix and retry.
      run.then((result) => {
        if (result) setPaymentModal(null);
      }).catch(() => {});
    },
    [paymentModal, withApproval, postMutation, recordPaymentMutation],
  );

  const handleReverse = useCallback(() => {
    modal.confirm(
      withConfirmKeyboard({
        title: t("reverseConfirmTitle"),
        content: t("reverseConfirmContent"),
        okText: t("actionReverse"),
        okButtonProps: { danger: true },
        cancelText: t("drawerCancel"),
        onOk: () => closeConfirmOnError(reverseMutation.mutateAsync()),
      }),
    );
  }, [modal, t, reverseMutation]);

  const { downloadPdf, printPdf, printReceipt, isPrintPending, isDownloadPending, isReceiptPending } = useDocumentPdfDownload({
    download: downloadSalesInvoicePdf,
    errorTitle: t("pdfError"),
  });

  const handleDownloadPdf = useCallback(() => {
    downloadPdf(invoiceId, loadedNumber);
  }, [downloadPdf, invoiceId, loadedNumber]);

  const handlePrint = useCallback(() => {
    printPdf(invoiceId, loadedNumber);
  }, [printPdf, invoiceId, loadedNumber]);

  const email = useSendDocumentEmail();
  const handleEmail = useCallback(() => {
    if (invoiceId != null) email.open("sales_invoice", invoiceId, loadedNumber);
  }, [email, invoiceId, loadedNumber]);

  const handlePrintReceipt = useCallback(() => {
    printReceipt(invoiceId, loadedNumber);
  }, [printReceipt, invoiceId, loadedNumber]);

  const handleCreateCreditNote = useCallback(() => {
    const id = normalizeEntityId(invoiceId);
    if (id == null) return;
    openDrawer({
      featureId: "salesCreditNotes",
      mode: "create",
      extras: { fromInvoiceId: id },
    });
  }, [invoiceId, openDrawer]);

  const handleDelete = useCallback(() => {
    const name = loadedNumber ?? String(invoiceId ?? "");
    modal.confirm(
      withConfirmKeyboard({
        title: t("deleteConfirmTitle"),
        content: t("deleteConfirmContent", { name }),
        okText: t("deleteConfirmOk"),
        okButtonProps: { danger: true },
        cancelText: t("drawerCancel"),
        onOk: () => closeConfirmOnError(deleteMutation.mutateAsync()),
      }),
    );
  }, [modal, t, deleteMutation, loadedNumber, invoiceId]);

  const patchLine = useCallback((index, patch) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }, []);

  const clearLine = useCallback((index) => {
    setLines((prev) => prev.map((line, i) => (i === index ? getEmptySalesInvoiceLine() : line)));
  }, []);

  const removeLine = useCallback((index) => {
    setLines((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      // Always keep at least one row; any cleared/filled row (including first) may be removed otherwise.
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  }, []);

  const addLine = useCallback(() => {
    setLines((prev) => [...prev, getEmptySalesInvoiceLine()]);
  }, []);

  const duplicateLine = useCallback((index) => {
    setLines((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const source = prev[index];
      const copy = {
        ...source,
        // Each unit has its own serials.
        serial_numbers: [],
        components: [],
        catalogReloadKey: 0,
      };
      return [...prev.slice(0, index + 1), copy, ...prev.slice(index + 1)];
    });
  }, []);

  const viewLineItem = useCallback((itemId) => {
    const id = normalizeEntityId(itemId);
    if (id == null) return;
    openStackedDrawer({ featureId: "items", id: String(id), mode: "view" });
  }, [openStackedDrawer]);

  const handleHeaderValuesChange = useCallback((changed) => {
    if (!changed || typeof changed !== "object") return;
    if ("invoice_date" in changed || "payment_terms_id" in changed || "customer_id" in changed) {
      dueOnAutoRef.current = true;
    }
    if ("due_on" in changed && !applyingDueOnRef.current) {
      dueOnAutoRef.current = false;
    }
    if ("warehouse_id" in changed) {
      const nextWarehouse = changed.warehouse_id;
      setLines((prev) =>
        prev.map((line) =>
          line.track_inventory && line.item_id && line.warehouse_id == null
            ? { ...line, warehouse_id: nextWarehouse }
            : line,
        ),
      );
    }
    if ("currency_id" in changed) {
      const nextId = changed.currency_id;
      const primaryId = drawerData.primaryCurrencyId;
      if (nextId == null || primaryId == null || toId(nextId) === toId(primaryId)) {
        form.setFieldsValue({ exchange_rate: 1 });
        return;
      }
      const rate = drawerData.rateFromPrimary(nextId);
      form.setFieldsValue({ exchange_rate: rate != null && rate > 0 ? rate : undefined });
    }
  }, [drawerData, form]);

  const baseTitle =
    mode === "create"
      ? t("drawerTitleCreate")
      : mode === "view" || readOnly
        ? t("drawerTitleView")
        : t("drawerTitleEdit");
  const title = loadedNumber ? `${baseTitle} # ${loadedNumber}` : baseTitle;

  // Receipts of payments recorded after posting, shown as header links (one per receipt).
  const invoiceReceiptLinks = (() => {
    const payments = Array.isArray(detailQuery.data?.payments) ? detailQuery.data.payments : [];
    /** @type {Map<string, { id: string; number: string }>} */
    const byId = new Map();
    for (const p of payments) {
      if (p?.customer_receipt_id == null || byId.has(String(p.customer_receipt_id))) continue;
      byId.set(String(p.customer_receipt_id), { id: String(p.customer_receipt_id), number: String(p.receipt_number ?? "") });
    }
    return [...byId.values()];
  })();

  const showDetailLoading = fetchRemoteDetail && detailQuery.isLoading;
  const keyboardEnabled = open && !readOnly && !submitting && !showDetailLoading;

  const lineKeyboardActionsRef = useRef(
    /** @type {{ duplicateLine?: (index: number) => void }} */ ({}),
  );

  useSalesInvoiceDrawerKeyboard({
    enabled: keyboardEnabled,
    rootRef: keyboardRootRef,
    linesLength: lines.length,
    customerReady,
    onAddLine: addLine,
    isLineEmpty: (index) => isSalesInvoiceLineEmpty(lines[index]),
    onClearLine: clearLine,
    onRemoveLine: removeLine,
    onDuplicateLine: (index) => {
      if (lineKeyboardActionsRef.current.duplicateLine) {
        lineKeyboardActionsRef.current.duplicateLine(index);
        return;
      }
      duplicateLine(index);
    },
  });

  return (
    <>
    <ResourceCrudDrawer
      documentBranch={detailEnabled && detailQuery.data && typeof detailQuery.data === "object" ? detailQuery.data : null}
      title={title}
      open={open}
      requestClose={requestClose}
      submitting={submitting}
      showExpand={false}
      placement="top"
      size="100%"
      className="sales-invoice-crud-drawer"
      headerExtra={
        <div className="flex items-center gap-3">
          {loadedOrder ? (
            <Button type="link" className="px-0" onClick={() => openStackedDrawer({ featureId: "salesOrders", id: String(loadedOrder.id), mode: "view" })}>
              {t("linkedOrder")} {loadedOrder.order_number}
            </Button>
          ) : null}
          <SalesInvoiceDrawerHeaderMeta
            t={t}
            invoiceStatus={effectiveStatus}
            paidTotal={displayTotals?.paid_total}
            netToPay={displayTotals?.net_to_pay}
          />
          {receiptAccess.canView
            ? invoiceReceiptLinks.map((receipt) => (
                <Button
                  key={receipt.id}
                  type="link"
                  className="px-0"
                  onClick={() => openStackedDrawer({ featureId: "customerReceipts", id: receipt.id, mode: "view" })}
                >
                  {t("linkedReceipt")} {receipt.number}
                </Button>
              ))
            : null}
        </div>
      }
      showDetailLoading={showDetailLoading}
      detailLoadFailed={Boolean(fetchRemoteDetail && detailEnabled && detailQuery.isError)}
      detailError={detailQuery.error}
      tApiErrors={tApiErrors}
      footer={
        <>
          <SalesInvoiceDrawerFooter
            readOnly={readOnly}
            t={t}
            forceClose={forceClose}
            requestClose={requestClose}
            submitting={submitting}
            saveDisabled={!canSubmitRequired}
            postDisabled={!canSubmitRequired || !access.canEdit}
            showDelete={!readOnly && invoiceId != null && access.canDelete}
            showReverse={effectiveStatus === "posted" && invoiceId != null && access.canReverse && !isOpeningInvoice}
            showPdf={invoiceId != null && access.canPrint && !isOpeningInvoice && isDocumentPdfPrintable("sales_invoice", effectiveStatus)}
            pdfLoading={isDownloadPending}
            printLoading={isPrintPending}
            onPrint={handlePrint}
            onPrintReceipt={handlePrintReceipt}
            receiptLoading={isReceiptPending}
            onDownloadPdf={handleDownloadPdf}
            onEmail={handleEmail}
            showCreateReceipt={
              effectiveStatus === "posted" &&
              invoiceId != null &&
              receiptAccess.canAdd &&
              Number(displayTotals?.net_to_pay) > 0
            }
            showCreateCreditNote={
              invoiceId != null &&
              creditNoteAccess.canAdd &&
              salesInvoiceHasCreditableBalance(detailQuery.data ?? tableSeedRecord)
            }
            onReverse={handleReverse}
            onCreateCreditNote={handleCreateCreditNote}
            onCreateReceipt={handleRecordPayment}
            postedBy={loadedPostedBy}
            postedAt={loadedPostedAt}
            onSave={handleSave}
            onPost={handlePost}
            onQuickPost={handleQuickPost}
            onDelete={handleDelete}
          />
          {email.dialog}
        </>
      }
    >
      <SalesInvoiceDrawerForm
        form={form}
        readOnly={readOnly || submitting}
        t={t}
        customerSeedOptions={drawerData.customerSeedOptions}
        warehouseOptions={drawerData.warehouseOptions}
        currencyOptions={drawerData.currencyOptions}
        salesmanOptions={drawerData.salesmanOptions}
        paymentMethodOptions={drawerData.paymentMethodOptions}
        paymentMethodSelectable={drawerData.paymentMethodSelectable}
        paymentTermOptions={drawerData.paymentTermOptions}
        warehousesPending={drawerData.warehousesPending}
        currenciesPending={drawerData.currenciesPending}
        salesmenPending={drawerData.salesmenPending}
        paymentMethodsPending={drawerData.paymentMethodsPending}
        paymentTermsPending={drawerData.paymentTermsPending}
        exchangeRateLocked={exchangeRateLocked}
        exchangeRateHelp={exchangeRateHelp}
        billingAddressOptions={billingAddressOptions}
        shippingAddressOptions={shippingAddressOptions}
        onOpenCustomerDrawer={
          !readOnly && customerAccess.canAdd ? () => openStackedDrawer({ featureId: "customers", mode: "create", onCreated: onCustomerCreated }) : undefined
        }
        onValuesChange={handleHeaderValuesChange}
        keyboardRootRef={keyboardRootRef}
      >
        <SalesInvoiceLineEditor
          lines={lines}
          pricing={linePricing}
          rateBanner={
            !readOnly ? (
              <LinePriceRateBanner
                count={linesAwaitingRate}
                manualCount={manualLinesAtOtherRate}
                disabled={submitting}
                t={t}
                onUpdate={updateLinePrices}
              />
            ) : null
          }
          readOnly={readOnly || submitting || !customerReady}
          taxContext={taxContext}
          warehouseOptions={drawerData.warehouseOptions}
          headerWarehouseId={warehouseId}
          canAddLine={canAddLine}
          canViewItem={itemAccess.canView}
          onPatchLine={patchLine}
          onClearLine={clearLine}
          onRemoveLine={removeLine}
          onDuplicateLine={duplicateLine}
          lineKeyboardActionsRef={lineKeyboardActionsRef}
          onAddLine={addLine}
          onViewItem={viewLineItem}
          t={t}
        />
        <SalesInvoiceTotals
          t={t}
          readOnly={readOnly || submitting}
          totals={displayTotals}
          currencySymbol={documentCurrencySymbol}
          pricesIncludeTax={documentIncludesTax}
          taxEnabled={Boolean(settings.taxEnabled)}
        />
        {effectiveStatus !== "draft" ? (
          <SalesInvoicePayments
            payments={detailQuery.data?.payments}
            currencySymbol={documentCurrencySymbol}
            invoiceCurrencyId={currencyId}
            extraCredit={detailQuery.data?.extra_credit}
            extraCreditUsed={detailQuery.data?.extra_credit_used}
            onOpenReceipt={
              receiptAccess.canView ? (id) => openStackedDrawer({ featureId: "customerReceipts", id, mode: "view" }) : null
            }
          />
        ) : null}
      </SalesInvoiceDrawerForm>
      {approvalModal}
      <SalesInvoicePaymentModal
        open={paymentModal != null}
        mode={paymentModal?.mode ?? "post"}
        amountDue={paymentModal?.mode === "record" ? displayTotals?.net_to_pay : displayTotals?.grand_total}
        currencyId={currencyId}
        customerId={formValuesWatch?.customer_id ?? null}
        invoiceId={invoiceId != null ? String(invoiceId) : null}
        exchangeRate={formValuesWatch?.exchange_rate}
        branchId={detailQuery.data?.branch_id ?? getActiveBranchId()}
        invoiceMethodId={formValuesWatch?.payment_method_id}
        currencySymbol={documentCurrencySymbol || drawerData.currencyCode(currencyId)}
        submitting={submitting}
        onCancel={() => setPaymentModal(null)}
        onSubmit={handlePaymentSubmit}
      />
    </ResourceCrudDrawer>
    </>
  );
}
