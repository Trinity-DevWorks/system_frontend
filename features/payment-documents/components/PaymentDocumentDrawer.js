"use client";

import DocumentMoreMenu, { documentOutputItems } from "@/shared/components/resource-drawer/DocumentMoreMenu";
import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";
import { PartyBalanceLabel } from "@/shared/components/party/PartyBalancePopover";
import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { applyApiFieldErrors } from "@/lib/drawer/applyApiFieldErrors";
import { closeConfirmOnError } from "@/lib/drawer/closeConfirmOnError";
import { normalizeEntityId } from "@/lib/entityId";
import { useResourceAccess } from "@/lib/permissions";
import { useCompanySettings } from "@/lib/company-settings";
import {
  amountsForRoundedHeader,
  convertPriceBetweenRates,
  paymentAmountForInvoiceOpen,
  positiveRate,
  rateFromPrimary,
  roundCashAmount,
} from "@/lib/currency/documentExchangeRate";
import { toId } from "@/shared/utils/id";
import { formatExchangeRate } from "@/shared/components/lines-grid/LinePriceInput";
import { dayjsDatePattern, formatTenantDate, formatTenantDateTime, formatTenantMoney } from "@/lib/tenant-format";
import ResourceCrudDrawer from "@/shared/components/resource-drawer/ResourceCrudDrawer";
import ResourceDrawerFieldLabel from "@/shared/components/resource-drawer/ResourceDrawerFieldLabel";
import LookupSelectWithCreate from "@/shared/components/resource-drawer/LookupSelectWithCreate";
import { useResourceDrawerCloseFlow } from "@/shared/components/resource-drawer/useResourceDrawerCloseFlow";
import { useDrawerSubmitShortcut, withConfirmKeyboard } from "@/shared/components/resource-drawer/useDrawerSubmitShortcut";
import TenantNumberInput from "@/shared/components/inputs/TenantNumberInput";
import { CURRENCIES_LIST_QUERY_KEY, fetchCurrencyNames, fetchCurrencyPairRates } from "@/features/currencies";
import { fetchCashBankAccountNames } from "@/features/cash-bank-accounts/api/cashBankAccounts.api";
import { defaultPaymentAccountId, paymentAccountOptions } from "@/features/cash-bank-accounts/utils/paymentCashBankAccount";
import { fetchPaymentMethodNames } from "@/features/payment-methods/api/paymentMethods.api";
import { getActiveBranchId } from "@/lib/active-branch";
import { PAYMENT_METHODS_LIST_QUERY_KEY } from "@/features/payment-methods/queries/paymentMethodsQueryKeys";
import { useDocumentPdfDownload } from "@/shared/hooks/useDocumentPdfDownload";
import { useSendDocumentEmail } from "@/features/document-email/hooks/useSendDocumentEmail";
import { isEmailableType } from "@/features/document-email/api/documentEmail.api";
import { PrinterOutlined } from "@ant-design/icons";
import { isDocumentPdfPrintable } from "@/shared/utils/documentPdf";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Col, DatePicker, Form, Input, Row, Select, Space, Tag } from "antd";
import dayjs from "dayjs";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PaymentAllocationGrid from "./PaymentAllocationGrid";
import ApplyCreditModal from "./ApplyCreditModal";
import {
  getPaymentDocumentStatusLabel,
  isPaymentDocumentDraft,
  moneyUnits,
  paymentDocumentStatusTagColor,
  unitsToAmount,
} from "../paymentDocumentUtils";

/**
 * @param {unknown} value
 */
function toIsoDate(value) {
  if (!value) return dayjs().format("YYYY-MM-DD");
  if (dayjs.isDayjs(value)) return value.format("YYYY-MM-DD");
  return String(value).slice(0, 10);
}

/**
 * @param {unknown} user
 */
function postedByDisplayName(user) {
  if (!user || typeof user !== "object") return null;
  const name = "name" in user && typeof user.name === "string" ? user.name.trim() : "";
  return name || null;
}

/**
 * @param {Record<string, unknown>} invoice
 * @param {string} invoiceIdField
 * @param {number} amount
 */
function invoiceCurrencyCode(invoice) {
  const currency = invoice.currency;
  if (currency && typeof currency === "object" && "code" in currency && currency.code) {
    return String(currency.code);
  }
  return "";
}

function rowFromInvoice(invoice, invoiceIdField, amount) {
  const invoiceId = String(invoice.id ?? invoice[invoiceIdField] ?? "");
  return {
    key: invoiceId,
    invoiceId,
    invoiceNumber: String(invoice.invoice_number ?? ""),
    invoiceDate: invoice.invoice_date ? String(invoice.invoice_date).slice(0, 10) : null,
    grandTotal: /** @type {string | number} */ (invoice.grand_total ?? 0),
    netToPay: /** @type {string | number} */ (invoice.net_to_pay ?? 0),
    currencyId: invoice.currency_id ?? null,
    currencyCode: invoiceCurrencyCode(invoice),
    amount,
  };
}

/**
 * @param {{
 *   open: boolean;
 *   mode: "create" | "edit" | "view";
 *   documentId: string | null;
 *   onClose: () => void;
 *   onCreated?: (record: Record<string, unknown>) => void;
 *   fromInvoiceId?: string | null;
 *   config: {
 *     resource: string;
 *     i18n: string;
 *     queryKey: readonly unknown[];
 *     detailPrefix: readonly unknown[];
 *     invoiceQueryKey: readonly unknown[];
 *     invoiceDetailPrefix: readonly unknown[];
 *     numberField: string;
 *     partyField: string;
 *     invoiceIdField: string;
 *     documentKey: string;
 *     api: {
 *       fetch: (id: string) => Promise<Record<string, unknown>>;
 *       create: (body: Record<string, unknown>) => Promise<Record<string, unknown>>;
 *       update: (id: string, body: Record<string, unknown>) => Promise<Record<string, unknown>>;
 *       remove: (id: string) => Promise<unknown>;
 *       syncAllocations: (id: string, body: { allocations: Array<Record<string, unknown>> }) => Promise<Record<string, unknown>>;
 *       post: (id: string) => Promise<Record<string, unknown>>;
 *       reverse: (id: string) => Promise<Record<string, unknown>>;
 *       downloadPdf: (id: string, documentNumber: string | undefined, options: { locale?: string }) => Promise<void>;
 *       openInvoices: (partyId: string, currencyId: number | string) => Promise<Array<Record<string, unknown>>>;
 *       fetchInvoice: (id: string) => Promise<Record<string, unknown>>;
 *     };
 *     party: {
 *       queryKey: readonly unknown[];
 *       fetchPage: (args: { search?: string; page?: number }) => Promise<{ rows: unknown[]; total: number }>;
 *       recentKind: string;
 *       selectorParams?: Record<string, unknown>;
 *     };
 *   };
 * }} props
 */
export default function PaymentDocumentDrawer({
  open,
  mode,
  documentId,
  onClose,
  onCreated,
  fromInvoiceId = null,
  config,
}) {
  const t = useTranslations(config.i18n);
  const tApiErrors = useTranslations("ApiErrors");
  const { message, modal, notification } = App.useApp();
  const access = useResourceAccess(config.resource);
  const { settings } = useCompanySettings();
  const queryClient = useQueryClient();
  const [form] = Form.useForm();
  const dateField = config.dateField || "payment_date";
  const [rows, setRows] = useState(/** @type {import("./PaymentAllocationGrid").AllocationRow[]} */ ([]));
  const [partySeed, setPartySeed] = useState(/** @type {{ value: unknown; label: string } | null} */ (null));
  const baselineRef = useRef("");
  const rowsRef = useRef(rows);
  const sessionRef = useRef("");
  const applyingRef = useRef(false);
  const amountLockRef = useRef(false);
  const amountEditedRef = useRef(false);
  const defaultMethodAppliedRef = useRef(false);
  const rateRef = useRef(1);
  const currencyRef = useRef(/** @type {number | string | null} */ (null));
  const skipRateSyncRef = useRef(false);
  const appliedInvoiceSeedRef = useRef("");

  const detailEnabled = open && documentId != null && (mode === "edit" || mode === "view");
  const detailQuery = useQuery({
    queryKey: [...config.detailPrefix, documentId],
    queryFn: () => config.api.fetch(/** @type {string} */ (documentId)),
    enabled: detailEnabled,
  });

  const record = detailEnabled ? detailQuery.data : null;
  const status = typeof record?.status === "string" ? record.status : mode === "create" ? "draft" : null;
  const readOnly = mode === "view" || (status != null && !isPaymentDocumentDraft(status));

  const partyId = Form.useWatch(config.partyField, form);
  const currencyId = Form.useWatch("currency_id", form);
  const paymentMethodId = Form.useWatch("payment_method_id", form);
  const headerAmount = Form.useWatch("amount", form);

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
  const methodsQuery = useQuery({
    queryKey: PAYMENT_METHODS_LIST_QUERY_KEY,
    queryFn: fetchPaymentMethodNames,
    enabled: open,
    staleTime: QUERY_STALE_TIME.catalog,
  });

  const accountsQuery = useQuery({
    queryKey: ["tenant", "cash-bank-accounts", "names"],
    queryFn: () => fetchCashBankAccountNames(),
    enabled: open,
    staleTime: QUERY_STALE_TIME.catalog,
  });
  // Money moves through one cash box / bank account; empty = the method's linked account (filled at post).
  const documentBranchId = record?.branch_id ?? getActiveBranchId();
  const cashAccounts = useMemo(() => (Array.isArray(accountsQuery.data) ? accountsQuery.data : []), [accountsQuery.data]);
  const cashAccountOptions = useMemo(
    () => paymentAccountOptions(cashAccounts, documentBranchId, currencyId),
    [cashAccounts, documentBranchId, currencyId],
  );
  const fillCashAccount = useCallback(
    (methodId, nextCurrencyId) => {
      const method = (Array.isArray(methodsQuery.data) ? methodsQuery.data : []).find((m) => toId(m?.id) === toId(methodId));
      form.setFieldValue("cash_bank_account_id", defaultPaymentAccountId(method, cashAccounts, documentBranchId, nextCurrencyId));
    },
    [cashAccounts, documentBranchId, form, methodsQuery.data],
  );

  const openInvoicesQuery = useQuery({
    queryKey: [...config.queryKey, "open-invoices", partyId ?? null, currencyId ?? null],
    queryFn: () => config.api.openInvoices(String(partyId), /** @type {number | string} */ (currencyId)),
    enabled: open && partyId != null && partyId !== "" && currencyId != null && currencyId !== "",
  });

  const currencyOptions = useMemo(
    () =>
      (currenciesQuery.data ?? [])
        .filter((row) => row?.is_active !== false)
        .map((row) => ({
          value: row.id,
          label: [row.code, row.name].filter(Boolean).join(" — ") || String(row.id),
        })),
    [currenciesQuery.data],
  );

  const methodOptions = useMemo(() => {
    const rows = Array.isArray(methodsQuery.data) ? methodsQuery.data : [];
    return rows
      .filter((row) => row && row.is_active !== false && row.type !== "credit")
      .map((row) => ({
        value: row.id,
        label: [row.code, row.name].filter(Boolean).join(" — ") || String(row.id),
        requires_reference: Boolean(row.requires_reference),
        type: row.type,
      }));
  }, [methodsQuery.data]);
  const allowCredit = Boolean(config.allowCredit);
  const chequeTracking = Boolean(config.chequeTracking);

  const selectedMethod = methodOptions.find((row) => Number(row.value) === toId(paymentMethodId));
  const exchangeRateLocked =
    currencyId == null ||
    settings.primaryCurrencyId == null ||
    toId(currencyId) === toId(settings.primaryCurrencyId);
  const exchangeRateWatch = Form.useWatch("exchange_rate", form);
  const currencyCode = (id) => {
    const row = (currenciesQuery.data ?? []).find((c) => toId(c.id) === toId(id));
    return String(row?.code ?? row?.name ?? "");
  };
  const exchangeRateHelp = exchangeRateLocked
    ? undefined
    : t("fieldExchangeRateHelp", {
        primary: currencyCode(settings.primaryCurrencyId),
        rate: positiveRate(exchangeRateWatch) != null ? formatExchangeRate(exchangeRateWatch) : "?",
        currency: currencyCode(currencyId),
      });

  const snapshotOf = useCallback(
    (nextRows) => {
      const values = form.getFieldsValue(true);
      return JSON.stringify({
        party: values[config.partyField] ?? null,
        currency_id: values.currency_id ?? null,
        exchange_rate: values.exchange_rate ?? null,
        payment_method_id: values.payment_method_id ?? null,
        cash_bank_account_id: values.cash_bank_account_id ?? null,
        [dateField]: toIsoDate(values[dateField]),
        amount: moneyUnits(values.amount),
        reference: values.reference ?? "",
        notes: values.notes ?? "",
        rows: nextRows.map((row) => [row.invoiceId, moneyUnits(row.amount)]),
      });
    },
    [config.partyField, dateField, form],
  );

  const snapshot = useCallback(() => snapshotOf(rows), [rows, snapshotOf]);

  const remember = useCallback(
    (nextRows) => {
      baselineRef.current = snapshotOf(nextRows);
    },
    [snapshotOf],
  );

  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  const applyRecord = useCallback(
    (next) => {
      if (!next) return;
      const allocations = Array.isArray(next.allocations) ? next.allocations : [];
      const nextRows = allocations.map((row) => ({
        key: String(row[config.invoiceIdField] ?? ""),
        invoiceId: String(row[config.invoiceIdField] ?? ""),
        invoiceNumber: String(row.invoice_number ?? ""),
        invoiceDate: row.invoice_date ? String(row.invoice_date).slice(0, 10) : null,
        grandTotal: /** @type {string | number} */ (row.grand_total ?? 0),
        netToPay: /** @type {string | number} */ (row.net_to_pay ?? 0),
        currencyId: row.currency_id ?? null,
        currencyCode: invoiceCurrencyCode(row),
        appliedAmount: row.applied_amount != null ? Number(row.applied_amount) : null,
        exchangeDifference: row.exchange_difference != null ? Number(row.exchange_difference) : null,
        amount: Number(row.amount ?? 0),
      }));
      applyingRef.current = true;
      amountEditedRef.current = Number(next.amount ?? 0) > 0;
      rateRef.current = positiveRate(next.exchange_rate) ?? 1;
      currencyRef.current = next.currency_id ?? null;
      form.setFieldsValue({
        [config.partyField]: next[config.partyField],
        currency_id: next.currency_id,
        exchange_rate: next.exchange_rate != null ? Number(next.exchange_rate) : 1,
        payment_method_id: next.payment_method_id,
        cash_bank_account_id: next.cash_bank_account_id ?? undefined,
        [dateField]: next[dateField] ? String(next[dateField]).slice(0, 10) : dayjs().format("YYYY-MM-DD"),
        amount: next.amount != null ? Number(next.amount) : undefined,
        reference: next.reference ?? "",
        notes: next.notes ?? "",
        cheque_number: next.cheque_number ?? "",
        cheque_bank: next.cheque_bank ?? "",
        cheque_due_date: next.cheque_due_date ? String(next.cheque_due_date).slice(0, 10) : undefined,
      });
      setRows(nextRows);
      remember(nextRows);
      applyingRef.current = false;
    },
    [config.invoiceIdField, config.partyField, dateField, form, remember],
  );

  useEffect(() => {
    if (!open) {
      sessionRef.current = "";
      return;
    }
    if (mode === "create") {
      if (sessionRef.current === "create") {
        const currentCurrency = form.getFieldValue("currency_id");
        if ((currentCurrency == null || currentCurrency === "") && settings.primaryCurrencyId != null) {
          const currentRows = rowsRef.current;
          const before = snapshotOf(currentRows);
          const wasClean = baselineRef.current === "" || baselineRef.current === before;
          applyingRef.current = true;
          form.setFieldValue("currency_id", settings.primaryCurrencyId);
          form.setFieldValue("exchange_rate", 1);
          rateRef.current = 1;
          currencyRef.current = settings.primaryCurrencyId;
          applyingRef.current = false;
          if (wasClean) remember(currentRows);
        }
        return;
      }
      sessionRef.current = "create";
      appliedInvoiceSeedRef.current = "";
      setPartySeed(null);
      applyingRef.current = true;
      amountEditedRef.current = false;
      defaultMethodAppliedRef.current = false;
      rateRef.current = 1;
      currencyRef.current = settings.primaryCurrencyId ?? null;
      form.setFieldsValue({
        [config.partyField]: undefined,
        currency_id: settings.primaryCurrencyId ?? undefined,
        exchange_rate: 1,
        payment_method_id: undefined,
        cash_bank_account_id: undefined,
        [dateField]: dayjs().format("YYYY-MM-DD"),
        amount: undefined,
        reference: "",
        notes: "",
      });
      setRows([]);
      remember([]);
      applyingRef.current = false;
      return;
    }
    if (!record?.id || sessionRef.current === String(record.id)) return;
    sessionRef.current = String(record.id);
    applyRecord(record);
  }, [applyRecord, config.partyField, dateField, form, mode, open, record, remember, settings.primaryCurrencyId, snapshotOf]);

  useEffect(() => {
    if (!open || mode !== "create" || defaultMethodAppliedRef.current) return;
    const current = form.getFieldValue("payment_method_id");
    if (current != null && current !== "") {
      defaultMethodAppliedRef.current = true;
      return;
    }
    const rows = Array.isArray(methodsQuery.data) ? methodsQuery.data : [];
    if (rows.length === 0) return;
    const preferred = rows.find(
      (row) => row && row.is_active !== false && row.type !== "credit" && row.is_default,
    );
    defaultMethodAppliedRef.current = true;
    if (preferred?.id == null) return;
    const currentRows = rowsRef.current;
    const before = snapshotOf(currentRows);
    const wasClean = baselineRef.current === "" || baselineRef.current === before;
    applyingRef.current = true;
    form.setFieldValue("payment_method_id", preferred.id);
    fillCashAccount(preferred.id, form.getFieldValue("currency_id"));
    applyingRef.current = false;
    if (wasClean) remember(currentRows);
  }, [fillCashAccount, form, methodsQuery.data, mode, open, remember, snapshotOf]);

  const invoiceSeedEnabled = open && mode === "create" && Boolean(fromInvoiceId);
  const invoiceSeedQuery = useQuery({
    queryKey: [...config.invoiceDetailPrefix, "payment-seed", fromInvoiceId],
    queryFn: () => config.api.fetchInvoice(/** @type {string} */ (fromInvoiceId)),
    enabled: invoiceSeedEnabled,
  });

  const applyInvoiceSeed = useCallback(() => {
    if (!invoiceSeedEnabled || sessionRef.current !== "create" || settings.primaryCurrencyId == null) return;
    if (!invoiceSeedQuery.data || currenciesQuery.isLoading || pairRatesQuery.isLoading) return;
    const invoice = invoiceSeedQuery.data;
    const stamp = `${fromInvoiceId}:${invoiceSeedQuery.dataUpdatedAt}`;
    if (appliedInvoiceSeedRef.current === stamp) return;

    const partyValue = invoice[config.partyField];
    const invoiceCurrencyId = invoice.currency_id;
    const openAmount = Number(invoice.net_to_pay ?? 0);
    const canApply =
      invoice.status === "posted" &&
      partyValue != null &&
      partyValue !== "" &&
      invoiceCurrencyId != null &&
      Number.isFinite(openAmount) &&
      openAmount > 0;
    if (!canApply) {
      appliedInvoiceSeedRef.current = stamp;
      message.warning(t("invoiceNotOpen"));
      return;
    }

    const isPrimary = toId(invoiceCurrencyId) === toId(settings.primaryCurrencyId);
    const liveRate = isPrimary
      ? 1
      : rateFromPrimary(pairRatesQuery.data ?? [], settings.primaryCurrencyId, invoiceCurrencyId);
    const rate = liveRate ?? positiveRate(invoice.exchange_rate);
    if (rate == null) {
      appliedInvoiceSeedRef.current = stamp;
      message.warning(t("exchangeRateRequired"));
      return;
    }

    const currency = (currenciesQuery.data ?? []).find((row) => toId(row.id) === toId(invoiceCurrencyId));
    const rounded = roundCashAmount(
      openAmount,
      currency?.smallest_unit,
      currency?.round_limit,
      settings.priceDecimalPlaces ?? 2,
    );
    const amount = rounded > 0 ? rounded : openAmount;
    const party = invoice[config.partyRelation];
    const nextRows = [rowFromInvoice(invoice, "id", amount)];
    appliedInvoiceSeedRef.current = stamp;
    applyingRef.current = true;
    amountEditedRef.current = false;
    rateRef.current = rate;
    currencyRef.current = /** @type {number | string} */ (invoiceCurrencyId);
    setPartySeed(
      party && typeof party === "object" && party.id != null
        ? { value: party.id, label: String(party.name ?? party.id) }
        : null,
    );
    form.setFieldsValue({
      [config.partyField]: partyValue,
      currency_id: invoiceCurrencyId,
      exchange_rate: rate,
    });
    rowsRef.current = nextRows;
    setRows(nextRows);
    amountLockRef.current = true;
    form.setFieldValue("amount", amount);
    amountLockRef.current = false;
    applyingRef.current = false;
    remember(nextRows);
  }, [
    config.partyField,
    config.partyRelation,
    currenciesQuery.data,
    currenciesQuery.isLoading,
    form,
    fromInvoiceId,
    invoiceSeedEnabled,
    invoiceSeedQuery.data,
    invoiceSeedQuery.dataUpdatedAt,
    message,
    pairRatesQuery.data,
    pairRatesQuery.isLoading,
    remember,
    settings.priceDecimalPlaces,
    settings.primaryCurrencyId,
    t,
  ]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- copy the source invoice into the new payment draft
    applyInvoiceSeed();
  }, [applyInvoiceSeed]);

  const headerPayload = useCallback(
    (values) => ({
      [config.partyField]: values[config.partyField],
      currency_id: values.currency_id,
      exchange_rate: exchangeRateLocked ? 1 : values.exchange_rate,
      payment_method_id: values.payment_method_id,
      cash_bank_account_id: values.cash_bank_account_id ?? null,
      [dateField]: toIsoDate(values[dateField]),
      amount: values.amount,
      reference: values.reference ? String(values.reference).trim() : null,
      notes: values.notes ? String(values.notes).trim() : null,
      ...(chequeTracking
        ? {
            cheque_number: values.cheque_number ? String(values.cheque_number).trim() : null,
            cheque_bank: values.cheque_bank ? String(values.cheque_bank).trim() : null,
            cheque_due_date: toIsoDate(values.cheque_due_date) ?? null,
          }
        : {}),
    }),
    [chequeTracking, config.partyField, dateField, exchangeRateLocked],
  );

  const invalidatePosted = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: config.queryKey });
    queryClient.invalidateQueries({ queryKey: config.detailPrefix });
    queryClient.invalidateQueries({ queryKey: config.invoiceQueryKey });
    queryClient.invalidateQueries({ queryKey: config.invoiceDetailPrefix });
    for (const key of config.extraQueryKeys ?? []) {
      queryClient.invalidateQueries({ queryKey: key });
    }
  }, [config.detailPrefix, config.extraQueryKeys, config.invoiceDetailPrefix, config.invoiceQueryKey, config.queryKey, queryClient]);

  const persist = useCallback(
    async (values, shouldPost, sourceRows = rows) => {
      const header = headerPayload(values);
      const allocations = sourceRows
        .filter((row) => row.invoiceId)
        .map((row) => ({
          [config.invoiceIdField]: row.invoiceId,
          amount: row.amount,
        }));
      /** @type {Record<string, unknown>} */
      let saved;
      let id = documentId == null ? null : normalizeEntityId(documentId);
      if (id == null) {
        saved = await config.api.create({ ...header, allocations });
        id = normalizeEntityId(saved?.id);
      } else {
        const loadedParty = record?.[config.partyField];
        const loadedCurrency = record?.currency_id;
        const partyChanged =
          String(values[config.partyField] ?? "") !== String(loadedParty ?? "") ||
          toId(values.currency_id) !== Number(loadedCurrency);
        if (partyChanged) {
          await config.api.syncAllocations(id, { allocations: [] });
        }
        await config.api.update(id, header);
        const synced = await config.api.syncAllocations(id, { allocations });
        saved = /** @type {Record<string, unknown>} */ (synced?.[config.documentKey] ?? synced);
      }
      if (id == null) throw new Error("Missing document id");
      if (shouldPost) {
        saved = await config.api.post(id);
        invalidatePosted();
      } else {
        queryClient.invalidateQueries({ queryKey: config.queryKey });
      }
      queryClient.setQueryData([...config.detailPrefix, id], saved);
      return saved;
    },
    [
      config.api,
      config.detailPrefix,
      config.documentKey,
      config.invoiceIdField,
      config.partyField,
      config.queryKey,
      documentId,
      headerPayload,
      invalidatePosted,
      queryClient,
      record,
      rows,
    ],
  );

  const saveMutation = useMutation({
    mutationFn: (
      /** @type {{ values: Record<string, unknown>; shouldPost: boolean; rows?: typeof rows }} */ args,
    ) => persist(args.values, args.shouldPost, args.rows ?? rows),
    onError: (err) => {
      if (!applyApiFieldErrors(form, err)) {
        notification.error({
          title: t("saveError"),
          description: getLocalizedApiErrorMessage(tApiErrors, err),
        });
      }
    },
    onSuccess: (saved, args) => {
      message.success(args.shouldPost ? t("postSuccess") : documentId == null ? t("createSuccess") : t("updateSuccess"));
      if (documentId == null) onCreated?.(saved);
      else applyRecord(saved);
    },
  });

  const reverseMutation = useMutation({
    mutationFn: () => config.api.reverse(/** @type {string} */ (documentId)),
    onSuccess: (saved) => {
      message.success(t("reverseSuccess"));
      invalidatePosted();
      queryClient.setQueryData([...config.detailPrefix, documentId], saved);
      applyRecord(saved);
    },
    onError: (err) => {
      notification.error({
        title: t("reverseError"),
        description: getLocalizedApiErrorMessage(tApiErrors, err),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => config.api.remove(/** @type {string} */ (documentId)),
    onSuccess: () => {
      message.success(t("deleteSuccess"));
      queryClient.invalidateQueries({ queryKey: config.queryKey });
      onClose();
    },
    onError: (err) => {
      notification.error({
        title: t("deleteError"),
        description: getLocalizedApiErrorMessage(tApiErrors, err),
      });
    },
  });

  const tEmail = useTranslations("DocumentEmail");
  const email = useSendDocumentEmail();
  const { downloadPdf, printPdf, printReceipt, isPrintPending, isDownloadPending, isReceiptPending } = useDocumentPdfDownload({
    download: config.api.downloadPdf,
    errorTitle: t("pdfError"),
  });

  const remainderUnits = moneyUnits(headerAmount) - rows.reduce((sum, row) => sum + moneyUnits(row.amount), 0);
  // Customer receipts may keep what is not allocated as customer credit (an advance payment).
  const canPost =
    access.canEdit &&
    moneyUnits(headerAmount) > 0 &&
    (allowCredit ? remainderUnits >= 0 : rows.length > 0 && remainderUnits === 0) &&
    rows.every((row) => moneyUnits(row.amount) > 0);
  const unappliedCredit = Number(record?.unapplied_amount ?? 0);
  const [creditOpen, setCreditOpen] = useState(false);

  const writeAmount = useCallback((value) => {
    amountLockRef.current = true;
    form.setFieldValue("amount", value);
    amountLockRef.current = false;
  }, [form]);

  const runSave = useCallback(
    (shouldPost) => {
      if (rows.some((row) => !row.invoiceId || moneyUnits(row.amount) <= 0)) {
        notification.error({ title: t("saveError"), description: t("allocationAmountRequired") });
        return;
      }
      form
        .validateFields()
        .then((values) => {
          const paymentCurrency = (currenciesQuery.data ?? []).find(
            (currency) => toId(currency.id) === toId(values.currency_id),
          );
          const roundedAmount = roundCashAmount(
            values.amount,
            paymentCurrency?.smallest_unit,
            paymentCurrency?.round_limit,
            settings.priceDecimalPlaces ?? 2,
          );
          const currentRows = rowsRef.current;
          const allocatedUnits = currentRows.reduce((sum, row) => sum + moneyUnits(row.amount), 0);
          // Part kept as customer credit: only the header is cash-rounded (it must still cover the allocations).
          const keepsCredit = allowCredit && moneyUnits(values.amount) > allocatedUnits;
          const roundedAmounts = keepsCredit
            ? moneyUnits(roundedAmount) >= allocatedUnits
              ? currentRows.map((row) => row.amount)
              : null
            : amountsForRoundedHeader(
                currentRows.map((row) => row.amount),
                roundedAmount,
              );
          if (moneyUnits(roundedAmount) <= 0 || roundedAmounts == null) {
            notification.error({ title: t("saveError"), description: t("allocationAmountRequired") });
            return;
          }
          const roundedRows = currentRows.map((row, index) => ({ ...row, amount: roundedAmounts[index] }));
          rowsRef.current = roundedRows;
          setRows(roundedRows);
          writeAmount(roundedAmount);
          saveMutation.mutate({
            values: { ...values, amount: roundedAmount },
            shouldPost,
            rows: roundedRows,
          });
        });
    },
    [allowCredit, currenciesQuery.data, form, notification, rows, saveMutation, settings.priceDecimalPlaces, t, writeAmount],
  );

  const confirmPost = useCallback(() => {
    modal.confirm(
      withConfirmKeyboard({
        title: t("postConfirmTitle"),
        content: t("postConfirmContent"),
        okText: t("actionPost"),
        cancelText: t("drawerCancel"),
        onOk: () => runSave(true),
      }),
    );
  }, [modal, runSave, t]);

  const shouldConfirmDiscard = useCallback(() => {
    if (readOnly || baselineRef.current === "") return false;
    return snapshot() !== baselineRef.current;
  }, [readOnly, snapshot]);

  const { forceClose, requestClose } = useResourceDrawerCloseFlow({
    readOnly,
    modal,
    t,
    onClose,
    shouldConfirmDiscard,
  });

  const submitting = saveMutation.isPending || reverseMutation.isPending || deleteMutation.isPending;
  useDrawerSubmitShortcut({
    enabled: open && !readOnly,
    submitting,
    onSave: () => runSave(false),
    saveDisabled: submitting,
    onPost: confirmPost,
    postDisabled: !canPost || submitting,
  });

  const onCurrencyChange = (nextId) => {
    if (nextId == null || settings.primaryCurrencyId == null || toId(nextId) === toId(settings.primaryCurrencyId)) {
      form.setFieldValue("exchange_rate", 1);
      return;
    }
    const rate = rateFromPrimary(pairRatesQuery.data ?? [], settings.primaryCurrencyId, nextId);
    form.setFieldValue("exchange_rate", rate ?? undefined);
  };

  const priceDecimals = settings.priceDecimalPlaces ?? 2;
  const partyReady = partyId != null && partyId !== "" && currencyId != null && currencyId !== "";
  const addInvoiceOptions = (openInvoicesQuery.data ?? [])
    .filter((invoice) => !rows.some((row) => row.invoiceId === String(invoice.id)))
    .map((invoice) => {
      const code = invoice.currency && typeof invoice.currency === "object" ? invoice.currency.code : "";
      const open = formatTenantMoney(invoice.net_to_pay);
      // Opening invoices / credits (old balances) show a tag and their number from the old system.
      const opening = invoice.is_opening
        ? [t("openingTag"), invoice.original_number].filter(Boolean).join(" ")
        : "";
      return {
        value: String(invoice.id),
        label: [invoice.invoice_number ?? invoice.id, opening, [code, open].filter(Boolean).join(" ")].filter(Boolean).join(" · "),
        invoice,
      };
    });
  const paymentCap = (invoiceCurrencyId, netToPay, rate, paymentCurrencyId) => {
    const paymentRate = positiveRate(rate ?? form.getFieldValue("exchange_rate")) ?? 1;
    const paymentCurrency = paymentCurrencyId ?? form.getFieldValue("currency_id");
    const same = toId(invoiceCurrencyId) === Number(paymentCurrency);
    const invoiceRate = same
      ? paymentRate
      : rateFromPrimary(pairRatesQuery.data ?? [], settings.primaryCurrencyId, invoiceCurrencyId);
    return paymentAmountForInvoiceOpen(netToPay, paymentRate, invoiceRate, same, priceDecimals);
  };

  const userEnteredAmount = () =>
    amountEditedRef.current && moneyUnits(form.getFieldValue("amount")) > 0;

  const roundPaymentCash = (amount) => {
    const currency = (currenciesQuery.data ?? []).find(
      (row) => toId(row.id) === Number(form.getFieldValue("currency_id")),
    );
    return roundCashAmount(amount, currency?.smallest_unit, currency?.round_limit, priceDecimals);
  };

  const sumRows = (nextRows) =>
    unitsToAmount(nextRows.reduce((sum, row) => sum + moneyUnits(row.amount), 0));

  const commitRows = (nextRows) => {
    rowsRef.current = nextRows;
    setRows(nextRows);
    writeAmount(sumRows(nextRows));
  };

  const lineUnitsWithin = (row, requestedUnits, rowsForBudget, keepHeader) => {
    const cap = paymentCap(row.currencyId, row.netToPay);
    const capUnits = cap == null ? null : moneyUnits(cap);
    let nextUnits = Math.max(0, requestedUnits);
    if (capUnits != null) nextUnits = Math.min(nextUnits, capUnits);
    if (keepHeader) {
      const headerUnits = moneyUnits(form.getFieldValue("amount"));
      const others = rowsForBudget.reduce(
        (sum, item) => (item.key === row.key ? sum : sum + moneyUnits(item.amount)),
        0,
      );
      nextUnits = Math.min(nextUnits, Math.max(0, headerUnits - others));
    }
    return nextUnits;
  };

  const repriceForRate = (oldRate, newRate, oldCurrencyId, nextCurrencyId) => {
    const from = positiveRate(oldRate);
    const to = positiveRate(newRate);
    if (from == null || to == null) return;
    rateRef.current = to;
    if (nextCurrencyId != null) currencyRef.current = nextCurrencyId;
    const prev = rowsRef.current;
    const next = prev.map((row) => {
      const oldCap = paymentCap(row.currencyId, row.netToPay, from, oldCurrencyId);
      const newCap = paymentCap(row.currencyId, row.netToPay, to, nextCurrencyId);
      const wasFull = oldCap != null && moneyUnits(row.amount) === moneyUnits(oldCap);
      const rawConverted = wasFull
        ? newCap
        : convertPriceBetweenRates(row.amount, from, to, priceDecimals);
      const converted = rawConverted == null ? null : roundPaymentCash(rawConverted);
      const convertedUnits = moneyUnits(converted ?? 0);
      const capUnits = newCap == null ? null : moneyUnits(newCap);
      const nextUnits = capUnits == null ? convertedUnits : Math.min(convertedUnits, capUnits);
      return { ...row, amount: unitsToAmount(nextUnits) };
    });
    rowsRef.current = next;
    setRows(next);
    if (userEnteredAmount()) {
      const converted = convertPriceBetweenRates(form.getFieldValue("amount"), from, to, priceDecimals);
      writeAmount(converted ?? 0);
      return;
    }
    if (next.length > 0) writeAmount(sumRows(next));
  };

  const addInvoice = (invoice) => {
    const cap = paymentCap(invoice.currency_id, invoice.net_to_pay);
    const capUnits = cap == null ? 0 : moneyUnits(cap);
    if (!userEnteredAmount()) {
      commitRows([...rowsRef.current, rowFromInvoice(invoice, "id", roundPaymentCash(unitsToAmount(capUnits)))]);
      return;
    }
    const headerUnits = moneyUnits(form.getFieldValue("amount"));
    const used = rowsRef.current.reduce((sum, row) => sum + moneyUnits(row.amount), 0);
    const lineUnits = Math.min(capUnits, Math.max(0, headerUnits - used));
    const next = [...rowsRef.current, rowFromInvoice(invoice, "id", unitsToAmount(lineUnits))];
    rowsRef.current = next;
    setRows(next);
  };

  const applyRemainder = (key) => {
    const keepHeader = userEnteredAmount();
    const prev = rowsRef.current;
    const next = prev.map((row) => {
      if (row.key !== key) return row;
      const cap = paymentCap(row.currencyId, row.netToPay);
      const capUnits = cap == null ? moneyUnits(row.amount) : moneyUnits(cap);
      const nextUnits = keepHeader
        ? lineUnitsWithin(row, capUnits, prev, true)
        : moneyUnits(roundPaymentCash(unitsToAmount(capUnits)));
      return { ...row, amount: unitsToAmount(nextUnits) };
    });
    if (keepHeader) {
      rowsRef.current = next;
      setRows(next);
      return;
    }
    commitRows(next);
  };

  const changeLineAmount = (key, amount) => {
    const keepHeader = userEnteredAmount();
    const prev = rowsRef.current;
    const next = prev.map((row) => {
      if (row.key !== key) return row;
      const nextUnits = lineUnitsWithin(row, Math.max(0, moneyUnits(amount ?? 0)), prev, keepHeader);
      return { ...row, amount: unitsToAmount(nextUnits) };
    });
    if (keepHeader) {
      rowsRef.current = next;
      setRows(next);
      return;
    }
    commitRows(next);
  };

  const number = record?.[config.numberField];
  const titleBase =
    mode === "create" ? t("drawerTitleCreate") : readOnly ? t("drawerTitleView") : t("drawerTitleEdit");
  const title = number ? `${titleBase} # ${number}` : titleBase;

  return (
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
        status ? (
          <Tag className="m-0" color={paymentDocumentStatusTagColor(status)}>
            {getPaymentDocumentStatusLabel(t, status)}
          </Tag>
        ) : null
      }
      showDetailLoading={(detailEnabled && detailQuery.isLoading) || (invoiceSeedEnabled && invoiceSeedQuery.isLoading)}
      detailLoadFailed={Boolean((detailEnabled && detailQuery.isError) || (invoiceSeedEnabled && invoiceSeedQuery.isError))}
      detailError={invoiceSeedEnabled && invoiceSeedQuery.isError ? invoiceSeedQuery.error : detailQuery.error}
      tApiErrors={tApiErrors}
      footer={
        readOnly ? (
          <div className="flex w-full min-w-0 items-center gap-3">
            {email.dialog}
            <div className="sales-invoice-drawer-footer-posted">
              <span className="sales-invoice-drawer-footer-posted-item">
                <span className="sales-invoice-drawer-footer-posted-label">{t("fieldPostedBy")}</span>
                <span className="sales-invoice-drawer-footer-posted-value">
                  {postedByDisplayName(record?.posted_by) || "\u2014"}
                </span>
              </span>
              <span className="sales-invoice-drawer-footer-posted-item">
                <span className="sales-invoice-drawer-footer-posted-label">{t("fieldPostedOn")}</span>
                <span className="sales-invoice-drawer-footer-posted-value">
                  {formatTenantDateTime(/** @type {string} */ (record?.posted_at)) || "\u2014"}
                </span>
              </span>
            </div>
            <Button onClick={forceClose}>{t("drawerClose")}</Button>
            <DocumentMoreMenu
              disabled={submitting}
              loading={isPrintPending || isReceiptPending || isDownloadPending}
              items={
                documentId != null && access.canPrint && isDocumentPdfPrintable(/** @type {any} */ (config.documentKey), status)
                  ? [
                      ...documentOutputItems({ t, onPrint: () => printPdf(documentId, number) }),
                      config.receiptPrint
                        ? {
                            key: "receipt",
                            icon: <PrinterOutlined />,
                            label: t("actionPrintReceipt"),
                            onClick: () => printReceipt(documentId, number),
                          }
                        : null,
                      ...documentOutputItems({
                        t,
                        onDownloadPdf: () => downloadPdf(documentId, number),
                        onEmail: isEmailableType(config.documentKey)
                          ? () => email.open(config.documentKey, documentId, number)
                          : null,
                        emailLabel: tEmail("actionMenu"),
                      }),
                    ]
                  : []
              }
            />
            {status === "posted" && access.canReverse ? (
              <Button
                danger
                loading={submitting}
                onClick={() =>
                  modal.confirm({
                    title: t("reverseConfirmTitle"),
                    content: t("reverseConfirmContent"),
                    okText: t("actionReverse"),
                    okButtonProps: { danger: true },
                    cancelText: t("drawerCancel"),
                    onOk: () => closeConfirmOnError(reverseMutation.mutateAsync()),
                  })
                }
              >
                {t("actionReverse")}
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="flex w-full min-w-0 items-center gap-3">
            {documentId != null && access.canDelete ? (
              <Button
                danger
                disabled={submitting}
                onClick={() =>
                  modal.confirm({
                    title: t("deleteConfirmTitle"),
                    content: t("deleteConfirmContent", { name: String(number ?? (formatTenantDate(record?.[dateField]) || t("statusDraft"))) }),
                    okText: t("deleteConfirmOk"),
                    okButtonProps: { danger: true },
                    cancelText: t("drawerCancel"),
                    onOk: () => closeConfirmOnError(deleteMutation.mutateAsync()),
                  })
                }
              >
                {t("actionDelete")}
              </Button>
            ) : null}
            <Space className="ms-auto">
              <Button onClick={requestClose} disabled={submitting}>
                {t("drawerCancel")}
              </Button>
              <Button disabled={submitting} loading={submitting} onClick={() => runSave(false)}>
                {t("drawerSave")}
              </Button>
              <Button type="primary" disabled={!canPost || submitting} loading={submitting} onClick={confirmPost}>
                {t("actionPost")}
              </Button>
            </Space>
          </div>
        )
      }
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        className="item-general-form sales-invoice-form"
        disabled={readOnly || submitting}
        onValuesChange={(changed) => {
          if (applyingRef.current || amountLockRef.current || readOnly) return;
          // A new method or currency picks that method's account for the currency.
          if ("payment_method_id" in changed || "currency_id" in changed) {
            fillCashAccount(form.getFieldValue("payment_method_id"), form.getFieldValue("currency_id"));
          }
          if (config.partyField in changed) {
            rowsRef.current = [];
            setRows([]);
            amountEditedRef.current = false;
            writeAmount(0);
          }
          if ("currency_id" in changed) {
            const oldRate = positiveRate(rateRef.current) ?? 1;
            const oldCurrencyId = currencyRef.current;
            skipRateSyncRef.current = true;
            onCurrencyChange(changed.currency_id);
            const newRate = positiveRate(form.getFieldValue("exchange_rate"));
            skipRateSyncRef.current = false;
            if (newRate != null) {
              repriceForRate(oldRate, newRate, oldCurrencyId, changed.currency_id);
            } else {
              currencyRef.current = changed.currency_id;
            }
          }
          if ("exchange_rate" in changed && !skipRateSyncRef.current) {
            const oldRate = positiveRate(rateRef.current) ?? 1;
            const newRate = positiveRate(changed.exchange_rate);
            if (newRate != null) {
              repriceForRate(oldRate, newRate, currencyRef.current, form.getFieldValue("currency_id"));
            }
          }
          if ("amount" in changed && !("currency_id" in changed) && !(config.partyField in changed)) {
            const requested = Math.max(0, moneyUnits(changed.amount));
            amountEditedRef.current = requested > 0;
            const prev = rowsRef.current;
            if (prev.length !== 1) return;
            const row = prev[0];
            const nextUnits = lineUnitsWithin(row, requested, prev, false);
            const next = [{ ...row, amount: unitsToAmount(nextUnits) }];
            rowsRef.current = next;
            setRows(next);
          }
        }}
      >
        <div className="sales-invoice-header payment-document-header">
          <div className="sales-invoice-header-pane">
            <Row gutter={[12, 8]}>
              <Col xs={24} md={8}>
                <LookupSelectWithCreate
                  form={form}
                  name={config.partyField}
                  label={
                    <PartyBalanceLabel
                      label={<ResourceDrawerFieldLabel text={t("fieldParty")} required />}
                      party={config.partyField === "supplier_id" ? "supplier" : "customer"}
                      partyField={config.partyField}
                    />
                  }
                  rules={[{ required: true, message: t("partyRequired") }]}
                  readOnly={readOnly}
                  fetchPage={config.party.fetchPage}
                  queryKey={config.party.queryKey}
                  queryParams={config.party.selectorParams}
                  recentKind={config.party.recentKind}
                  seedOptions={
                    partySeed
                      ? [partySeed]
                      : record?.[config.partyRelation]?.id
                        ? [
                            {
                              value: record[config.partyRelation].id,
                              label: String(record[config.partyRelation].name ?? record[config.partyRelation].id),
                            },
                          ]
                        : []
                  }
                  recentLabel={t("selectorRecent")}
                  clearRecentLabel={t("selectorClearRecent")}
                  placeholder={t("fieldPartyPlaceholder")}
                />
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  name={dateField}
                  label={<ResourceDrawerFieldLabel text={t("fieldDate")} required />}
                  rules={[{ required: true, message: t("dateRequired") }]}
                  getValueProps={(value) => ({
                    value: value ? (dayjs.isDayjs(value) ? value : dayjs(value)) : undefined,
                  })}
                >
                  <DatePicker className="w-full" format={dayjsDatePattern()} />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  name="payment_method_id"
                  label={<ResourceDrawerFieldLabel text={t("fieldMethod")} required />}
                  rules={[{ required: true, message: t("methodRequired") }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    options={methodOptions}
                    loading={methodsQuery.isPending}
                    placeholder={t("fieldMethodPlaceholder")}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="cash_bank_account_id" label={<ResourceDrawerFieldLabel text={t("fieldCashBank")} />}>
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    options={cashAccountOptions}
                    loading={accountsQuery.isPending}
                    placeholder={t("fieldCashBankAuto")}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  label={
                    <span className="invisible" aria-hidden="true">
                      <ResourceDrawerFieldLabel text={t("fieldAmount")} required />
                    </span>
                  }
                >
                  <div className="sales-invoice-exchange-rate-inline">
                    <ResourceDrawerFieldLabel text={t("fieldAmount")} required />
                    <div className="sales-invoice-exchange-rate-input">
                      <Form.Item name="amount" noStyle rules={[{ required: true, message: t("amountRequired") }]}>
                        <TenantNumberInput kind="money" className="w-full" min={0} />
                      </Form.Item>
                    </div>
                  </div>
                </Form.Item>
              </Col>
            </Row>
          </div>
          <div className="sales-invoice-header-pane">
            <div className="payment-document-side-fields">
              <Form.Item
                name="reference"
                label={
                  <ResourceDrawerFieldLabel text={t("fieldReference")} required={Boolean(selectedMethod?.requires_reference)} />
                }
                rules={
                  selectedMethod?.requires_reference
                    ? [{ required: true, message: t("referenceRequired") }]
                    : []
                }
              >
                <Input maxLength={128} placeholder={t("fieldReferencePlaceholder")} />
              </Form.Item>
              <Form.Item
                name="notes"
                className={readOnly ? undefined : "payment-document-notes-span"}
                label={<ResourceDrawerFieldLabel text={t("fieldNotes")} optional />}
              >
                {readOnly ? <Input maxLength={2000} /> : <Input.TextArea maxLength={2000} />}
              </Form.Item>
              {readOnly ? null : (
                <Form.Item label={<ResourceDrawerFieldLabel text={t("addInvoice")} />}>
                  <Select
                    className="w-full"
                    showSearch
                    optionFilterProp="label"
                    placeholder={partyReady ? t("addInvoice") : t("addInvoiceLocked")}
                    disabled={!partyReady}
                    loading={openInvoicesQuery.isFetching}
                    value={null}
                    options={addInvoiceOptions}
                    onChange={(_value, option) => {
                      const selected = /** @type {{ invoice?: Record<string, unknown> }} */ (option);
                      if (selected?.invoice) addInvoice(selected.invoice);
                    }}
                  />
                </Form.Item>
              )}
              <Form.Item
                name="currency_id"
                label={<ResourceDrawerFieldLabel text={t("fieldCurrency")} required />}
                rules={[{ required: true, message: t("currencyRequired") }]}
              >
                <Select
                  showSearch
                  optionFilterProp="label"
                  options={currencyOptions}
                  loading={currenciesQuery.isPending}
                  placeholder={t("fieldCurrencyPlaceholder")}
                />
              </Form.Item>
              <Form.Item
                label={
                  <span className="invisible" aria-hidden="true">
                    <ResourceDrawerFieldLabel text={t("fieldExchangeRate")} required />
                  </span>
                }
              >
                <div className="sales-invoice-exchange-rate-inline">
                  <ResourceDrawerFieldLabel text={t("fieldExchangeRate")} required help={exchangeRateHelp} />
                  <div className="sales-invoice-exchange-rate-input">
                    <Form.Item
                      name="exchange_rate"
                      noStyle
                      rules={[{ required: true, message: t("exchangeRateRequired") }]}
                    >
                      <TenantNumberInput
                        kind="rate"
                        className="w-full"
                        min={0.000000000001}
                        disabled={readOnly || exchangeRateLocked}
                      />
                    </Form.Item>
                  </div>
                </div>
              </Form.Item>
              {chequeTracking && selectedMethod?.type === "cheque" ? (
                <>
                  <Form.Item
                    name="cheque_number"
                    label={<ResourceDrawerFieldLabel text={t("fieldChequeNumber")} required />}
                    rules={[{ required: true, message: t("chequeRequired") }]}
                  >
                    <Input maxLength={64} />
                  </Form.Item>
                  <Form.Item name="cheque_bank" label={<ResourceDrawerFieldLabel text={t("fieldChequeBank")} optional />}>
                    <Input maxLength={128} />
                  </Form.Item>
                  <Form.Item
                    name="cheque_due_date"
                    label={<ResourceDrawerFieldLabel text={t("fieldChequeDueDate")} required />}
                    rules={[{ required: true, message: t("chequeRequired") }]}
                    getValueProps={(value) => ({ value: value ? (dayjs.isDayjs(value) ? value : dayjs(value)) : undefined })}
                    normalize={(value) => (value && dayjs.isDayjs(value) ? value.format("YYYY-MM-DD") : value ?? undefined)}
                  >
                    <DatePicker className="w-full" format={dayjsDatePattern()} />
                  </Form.Item>
                </>
              ) : null}
            </div>
          </div>
        </div>
        {allowCredit && !readOnly && remainderUnits > 0 && moneyUnits(headerAmount) > 0 ? (
          <div className="mb-2 flex justify-end text-sm">
            <Tag color="blue" className="!m-0">
              {t("keptAsCredit", { amount: formatTenantMoney(unitsToAmount(remainderUnits)) })}
            </Tag>
          </div>
        ) : null}
        {allowCredit && status === "posted" && unappliedCredit > 0 ? (
          <div className="mb-2 flex items-center justify-end gap-2 text-sm">
            <Tag color="blue" className="!m-0">
              {t("creditLeft", { amount: formatTenantMoney(unappliedCredit) })}
            </Tag>
            {access.canEdit && config.api.applyCredit ? (
              <Button size="small" onClick={() => setCreditOpen(true)}>
                {t("applyCredit")}
              </Button>
            ) : null}
          </div>
        ) : null}
        <PaymentAllocationGrid
          t={t}
          readOnly={readOnly || submitting}
          rows={rows}
          headerAmount={headerAmount}
          receiptCurrencyId={currencyId}
          receiptRate={positiveRate(exchangeRateWatch) ?? 1}
          primaryCurrencyId={settings.primaryCurrencyId}
          pairRates={pairRatesQuery.data ?? []}
          priceDecimals={priceDecimals}
          onAmount={changeLineAmount}
          currencies={currenciesQuery.data ?? []}
          differenceField={
            config.resource === "supplier_payments"
              ? "allowed_difference_in_payment"
              : "allowed_difference_in_receipt"
          }
          onApplyRemainder={applyRemainder}
          onRemove={(key) => commitRows(rowsRef.current.filter((row) => row.key !== key))}
        />
      </Form>
      {allowCredit && config.api.applyCredit && documentId != null ? (
        <ApplyCreditModal
          open={creditOpen}
          i18n={config.i18n}
          creditLeft={unappliedCredit}
          currencyCode={currencyCode(currencyId)}
          invoices={Array.isArray(openInvoicesQuery.data) ? openInvoicesQuery.data : []}
          invoicesLoading={openInvoicesQuery.isFetching}
          onApply={(body) => config.api.applyCredit(String(documentId), body)}
          onClose={() => setCreditOpen(false)}
          onApplied={async () => {
            setCreditOpen(false);
            invalidatePosted();
            const saved = await config.api.fetch(String(documentId));
            queryClient.setQueryData([...config.detailPrefix, documentId], saved);
            applyRecord(saved);
          }}
        />
      ) : null}
    </ResourceCrudDrawer>
  );
}
