"use client";

import { inventoryCostingMethodOptions } from "@/lib/inventory-costing";
import { dayjsDatePattern } from "@/lib/tenant-format";
import { DatePicker, Form, InputNumber, Select, Switch, Typography } from "antd";
import dayjs from "dayjs";
import { useLocale } from "next-intl";
import { useMemo } from "react";
import { useCountriesQuery } from "../queries/useCountriesQuery";

/**
 * @returns {{ value: string, label: string }[]}
 */
function timezoneOptions() {
  try {
    if (typeof Intl !== "undefined" && typeof Intl.supportedValuesOf === "function") {
      return Intl.supportedValuesOf("timeZone").map((tz) => ({
        value: tz,
        label: tz,
      }));
    }
  } catch {
    /* fall through */
  }
  return [
    { value: "UTC", label: "UTC" },
    { value: "Asia/Beirut", label: "Asia/Beirut" },
    { value: "Asia/Riyadh", label: "Asia/Riyadh" },
    { value: "Asia/Dubai", label: "Asia/Dubai" },
    { value: "Europe/London", label: "Europe/London" },
    { value: "America/New_York", label: "America/New_York" },
  ];
}

/**
 * @param {{
 *   form: import("antd").FormInstance;
 *   t: (key: string) => string;
 *   onFinish: (values: Record<string, unknown>) => void;
 *   disabled?: boolean;
 *   onValuesChange?: () => void;
 *   showPeriodLock?: boolean;
 *   canEditLock?: boolean;
 *   canReopenLock?: boolean;
 *   savedLockDate?: string | null;
 *   fiscalYearStartLocked?: boolean;
 *   costingMethodLocked?: boolean;
 *   openYearHint?: string | null;
 * }} props
 */
export default function CompanySettingsForm({
  form,
  t,
  onFinish,
  disabled = false,
  onValuesChange,
  showPeriodLock = false,
  canEditLock = false,
  canReopenLock = false,
  savedLockDate = null,
  fiscalYearStartLocked = false,
  costingMethodLocked = false,
  openYearHint = null,
}) {
  const locale = useLocale();
  const timezones = useMemo(() => timezoneOptions(), []);
  const fiscalMonths = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { month: "long" });
    return Array.from({ length: 12 }, (_, index) => ({
      value: index + 1,
      label: formatter.format(new Date(2026, index, 1)),
    }));
  }, [locale]);
  const { countries, isPending: countriesLoading } = useCountriesQuery();
  const countryCodes = useMemo(
    () => new Set(countries.map((country) => country.code)),
    [countries],
  );
  const countryOptions = useMemo(() => {
    return countries.map((country) => ({
      value: country.code,
      label: country.name,
    }));
  }, [countries]);

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={disabled ? false : "optional"}
      disabled={disabled}
      onFinish={onFinish}
      onValuesChange={onValuesChange}
    >
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="country"
          label={t("fieldCountry")}
          rules={[
            {
              validator: async (_, value) => {
                if (value == null || value === "") return;
                const code = String(value).trim().toUpperCase();
                if (countryCodes.size > 0 && !countryCodes.has(code)) {
                  throw new Error(t("fieldCountryInvalid"));
                }
              },
            },
          ]}
        >
          <Select
            allowClear
            showSearch
            loading={countriesLoading}
            placeholder={t("fieldCountryPlaceholder")}
            optionFilterProp="label"
            filterOption={(input, option) => {
              const query = String(input).trim().toLowerCase();
              if (!query) return true;
              const label = String(option?.label ?? "").toLowerCase();
              const value = String(option?.value ?? "").toLowerCase();
              return label.includes(query) || value.includes(query);
            }}
            options={countryOptions}
          />
        </Form.Item>
        <Form.Item
          name="preferred_language"
          label={t("fieldPreferredLanguage")}
          rules={[{ required: true, message: t("fieldPreferredLanguageRequired") }]}
        >
          <Select
            options={[
              { value: "en", label: t("languageEn") },
              { value: "ar", label: t("languageAr") },
            ]}
          />
        </Form.Item>
      </div>

      <Form.Item
        name="timezone"
        label={t("fieldTimezone")}
        rules={[{ required: true, message: t("fieldTimezoneRequired") }]}
      >
        <Select
          showSearch
          optionFilterProp="label"
          options={timezones}
        />
      </Form.Item>

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="date_format"
          label={t("fieldDateFormat")}
          rules={[{ required: true, message: t("fieldDateFormatRequired") }]}
        >
          <Select
            options={[
              { value: "Y-m-d", label: t("dateFormatYmdDash") },
              { value: "d/m/Y", label: t("dateFormatDmYSlash") },
              { value: "m/d/Y", label: t("dateFormatMdYSlash") },
              { value: "d-m-Y", label: t("dateFormatDmYDash") },
              { value: "d.m.Y", label: t("dateFormatDmYDot") },
            ]}
          />
        </Form.Item>
        <Form.Item
          name="number_format"
          label={t("fieldNumberFormat")}
          rules={[{ required: true, message: t("fieldNumberFormatRequired") }]}
        >
          <Select
            options={[
              { value: "comma_dot", label: t("numberFormatCommaDot") },
              { value: "dot_comma", label: t("numberFormatDotComma") },
              { value: "space_dot", label: t("numberFormatSpaceDot") },
              { value: "space_comma", label: t("numberFormatSpaceComma") },
            ]}
          />
        </Form.Item>
      </div>

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="price_rounding_mode"
          label={t("fieldPriceRoundingMode")}
          rules={[
            { required: true, message: t("fieldPriceRoundingModeRequired") },
          ]}
        >
          <Select
            options={[
              { value: "half_up", label: t("roundingHalfUp") },
              { value: "half_even", label: t("roundingHalfEven") },
              { value: "up", label: t("roundingUp") },
              { value: "down", label: t("roundingDown") },
            ]}
          />
        </Form.Item>
        <Form.Item
          name="price_decimal_places"
          label={t("fieldPriceDecimalPlaces")}
          rules={[
            { required: true, message: t("fieldPriceDecimalPlacesRequired") },
          ]}
        >
          <InputNumber className="w-full" min={0} max={6} precision={0} />
        </Form.Item>
      </div>

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="tax_enabled"
          label={t("fieldTaxEnabled")}
          extra={t("fieldTaxEnabledHelp")}
          valuePropName="checked"
        >
          <Switch
            checkedChildren={t("switchOn")}
            unCheckedChildren={t("switchOff")}
          />
        </Form.Item>
        <Form.Item
          name="tax_price_mode"
          label={t("fieldTaxPriceMode")}
          extra={t("fieldTaxPriceModeHelp")}
          rules={[{ required: true, message: t("fieldTaxPriceModeRequired") }]}
        >
          <Select
            options={[
              { value: "exclusive", label: t("taxPriceModeExclusive") },
              { value: "inclusive", label: t("taxPriceModeInclusive") },
            ]}
          />
        </Form.Item>
      </div>
      <Form.Item
        name="inventory_costing_method"
        label={t("fieldInventoryCostingMethod")}
        extra={costingMethodLocked ? t("fieldInventoryCostingMethodLocked") : t("fieldInventoryCostingMethodHelp")}
        rules={[{ required: true, message: t("fieldInventoryCostingMethodRequired") }]}
      >
        <Select options={inventoryCostingMethodOptions(t)} disabled={disabled || costingMethodLocked} />
      </Form.Item>
      <Form.Item
        name="allow_negative_stock"
        label={t("fieldAllowNegativeStock")}
        extra={t("fieldAllowNegativeStockHelp")}
        valuePropName="checked"
      >
        <Switch
          checkedChildren={t("switchOn")}
          unCheckedChildren={t("switchOff")}
        />
      </Form.Item>

      <Typography.Title level={5} className="!mt-2">{t("groupAccounting")}</Typography.Title>
      <Form.Item
        name="fiscal_year_start_month"
        label={t("fieldFiscalYearStartMonth")}
        extra={fiscalYearStartLocked ? t("fieldFiscalYearStartLocked") : t("fieldFiscalYearStartMonthHelp")}
        rules={[{ required: true, message: t("fieldFiscalYearStartMonth") }]}
      >
        <Select options={fiscalMonths} disabled={disabled || fiscalYearStartLocked} />
      </Form.Item>
      {showPeriodLock ? (
        <Form.Item
          name="books_closed_through"
          label={t("fieldBooksClosedThrough")}
          extra={openYearHint ? `${t("fieldBooksClosedThroughHelp")} ${openYearHint}` : t("fieldBooksClosedThroughHelp")}
          getValueProps={(value) => ({ value: value ? dayjs(value) : null })}
          normalize={(value) => (value ? value.format("YYYY-MM-DD") : null)}
        >
          <DatePicker
            className="w-full"
            format={dayjsDatePattern()}
            allowClear={canReopenLock}
            disabled={!canEditLock && !canReopenLock}
            disabledDate={(current) => {
              if (!current) return false;
              const day = current.format("YYYY-MM-DD");
              if (!savedLockDate) return !canEditLock;
              if (day < savedLockDate && !canReopenLock) return true;
              if (day > savedLockDate && !canEditLock) return true;
              return false;
            }}
          />
        </Form.Item>
      ) : null}
      <Form.Item
        name="budget_warnings_enabled"
        label={t("fieldBudgetWarnings")}
        extra={t("fieldBudgetWarningsHelp")}
        valuePropName="checked"
      >
        <Switch checkedChildren={t("switchOn")} unCheckedChildren={t("switchOff")} />
      </Form.Item>
      <Form.Item name="budget_warning_scope" label={t("fieldBudgetWarningScope")} extra={t("fieldBudgetWarningScopeHelp")}>
        <Select
          options={[
            { value: "month", label: t("budgetScopeMonth") },
            { value: "ytd", label: t("budgetScopeYtd") },
          ]}
        />
      </Form.Item>
    </Form>
  );
}
