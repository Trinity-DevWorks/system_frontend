"use client";

import { useCompanySettings } from "@/lib/company-settings";
import {
  formatTenantGroupedInput,
  parseTenantGroupedInput,
  tenantDecimalStep,
  tenantNumberSeparators,
} from "@/lib/tenant-format";
import { LineCellLabelContext } from "@/shared/components/LineCellLabelContext";
import { EXCHANGE_RATE_DECIMALS } from "@/lib/currency/documentExchangeRate";
import { Button, ConfigProvider, Input, InputNumber, Space, Tooltip } from "antd";
import { useContext } from "react";

/**
 * @typedef {"money" | "quantity" | "percent" | "rate" | "integer"} TenantNumberKind
 */

/**
 * @param {TenantNumberKind} kind
 * @param {import("@/lib/company-settings").CompanySettings} settings
 * @returns {number}
 */
function decimalsForKind(kind, settings) {
  if (kind === "money") return settings.priceDecimalPlaces;
  if (kind === "percent") return 2;
  if (kind === "rate") return EXCHANGE_RATE_DECIMALS;
  if (kind === "integer") return 0;
  return 6;
}

/**
 * Rates keep 12 decimals (1 primary = rate × currency) but display without padding zeros.
 *
 * @param {string | number | undefined} value
 * @param {{ userTyping: boolean; input: string }} info
 */
function formatRateInput(value, info) {
  if (info?.userTyping) return info.input;
  if (value === undefined || value === null || value === "") return "";
  const n = Number(value);
  if (!Number.isFinite(n)) return formatTenantGroupedInput(value);
  const fixed = n.toFixed(EXCHANGE_RATE_DECIMALS);
  const trimmed = fixed.includes(".") ? fixed.replace(/\.?0+$/, "") : fixed;
  return formatTenantGroupedInput(trimmed);
}

/**
 * Quantities keep 6 decimals but display without padding zeros.
 *
 * @param {string | number | undefined} value
 * @param {{ userTyping: boolean }} info
 */
function formatQuantityInput(value, info) {
  const text = formatTenantGroupedInput(value);
  if (info?.userTyping) return text;
  const { decimal } = tenantNumberSeparators();
  const at = text.indexOf(decimal);
  if (at === -1) return text;
  const fraction = text.slice(at + 1).replace(/0+$/, "");
  return fraction ? `${text.slice(0, at)}${decimal}${fraction}` : text.slice(0, at);
}

/**
 * InputNumber that applies company number format (and price decimals for money).
 *
 * @param {{
 *   kind?: TenantNumberKind,
 *   decimals?: number,
 *   step?: number,
 *   onAddonClick?: () => void,
 *   addonTitle?: string,
 *   [key: string]: unknown,
 * }} props `onAddonClick` turns the symbol after the input into a button (e.g. to switch currency).
 */
export default function TenantNumberInput({
  kind = "quantity",
  decimals,
  step,
  precision: _precision,
  formatter,
  parser,
  addonAfter,
  onAddonClick,
  addonTitle,
  className,
  ...rest
}) {
  const { settings } = useCompanySettings();
  const places = decimals ?? decimalsForKind(kind, settings);
  const trimRate = kind === "rate" && decimals == null;
  const trimQuantity = kind === "quantity" && decimals == null;
  const { componentDisabled } = ConfigProvider.useConfig();
  const disabled = rest.disabled ?? componentDisabled;
  const lineLabel = useContext(LineCellLabelContext);
  const input = (
    <InputNumber
      aria-label={lineLabel}
      {...rest}
      // A limit only means something while typing: a closed document's numbers are not wrong.
      min={disabled ? undefined : rest.min}
      max={disabled ? undefined : rest.max}
      className={addonAfter ? "min-w-0 flex-1" : className}
      precision={trimRate ? undefined : places}
      step={step ?? (trimRate ? 0.0001 : tenantDecimalStep(places))}
      formatter={formatter ?? (trimRate ? formatRateInput : trimQuantity ? formatQuantityInput : formatTenantGroupedInput)}
      parser={parser ?? parseTenantGroupedInput}
    />
  );
  if (addonAfter == null || addonAfter === "") return input;

  return (
    <Space.Compact block className={className}>
      {input}
      {onAddonClick ? (
        <Tooltip title={addonTitle}>
          <Button
            disabled={Boolean(rest.disabled)}
            aria-label={addonTitle}
            onClick={onAddonClick}
            className="tenant-number-symbol tenant-number-symbol-button"
          >
            {String(addonAfter)}
          </Button>
        </Tooltip>
      ) : (
      <Input
        readOnly
        tabIndex={-1}
        disabled={Boolean(rest.disabled)}
        value={String(addonAfter)}
        className="tenant-number-symbol"
      />
      )}
    </Space.Compact>
  );
}
