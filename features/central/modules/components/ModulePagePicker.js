"use client";

import { formatTenantMoney } from "@/lib/tenant-format";
import { DownOutlined, RightOutlined } from "@ant-design/icons";
import { Alert, Button, Checkbox, Empty, Spin, Tag, Typography, theme } from "antd";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  CORE_MODULE_CODE,
  enableModulePages,
  moduleSelectionTotals,
  moduleSelectionWarnings,
  normalizeModuleSelection,
} from "../utils/moduleSelection";

/**
 * Choose a tenant's modules and the pages inside each one, with a warning when a page needs a page
 * that is switched off ("Add missing pages" turns them back on) and the price total.
 *
 * Works as an antd form control: `value` / `onChange` hold `[{ code, disabled_resources }]`.
 *
 * @param {{
 *   value?: import("../utils/moduleSelection").ModuleSelectionRow[];
 *   onChange?: (next: import("../utils/moduleSelection").ModuleSelectionRow[]) => void;
 *   catalog: Record<string, any>[];
 *   loading?: boolean;
 *   disabled?: boolean;
 *   plan?: { name?: string, price?: unknown, currency?: string, billing_cycle?: string } | null;
 * }} props
 */
export default function ModulePagePicker({ value, onChange, catalog, loading = false, disabled = false, plan = null }) {
  const t = useTranslations("CentralModules");
  const tPages = useTranslations("PermissionsPage");
  const { token } = theme.useToken();
  const [open, setOpen] = useState(/** @type {Set<string>} */ (new Set()));

  const selection = useMemo(() => normalizeModuleSelection(value), [value]);
  const warnings = useMemo(() => moduleSelectionWarnings(selection, catalog), [selection, catalog]);
  const totals = useMemo(() => moduleSelectionTotals(selection, catalog, plan), [selection, catalog, plan]);

  const pageLabel = (key) => (tPages.has(`resources.${key}`) ? tPages(`resources.${key}`) : key);
  const rowOf = (code) => selection.find((r) => r.code === code);
  const emit = (next) => onChange?.(normalizeModuleSelection(next));

  const toggleModule = (code, on) => {
    if (code === CORE_MODULE_CODE) return;
    emit(on ? [...selection, { code, disabled_resources: [] }] : selection.filter((r) => r.code !== code));
  };

  const togglePage = (code, page, on) => {
    emit(
      selection.map((r) =>
        r.code !== code
          ? r
          : {
              ...r,
              disabled_resources: on
                ? r.disabled_resources.filter((p) => p !== page)
                : [...r.disabled_resources, page],
            },
      ),
    );
  };

  const setAllPages = (code, on, pages) => {
    emit(
      selection.map((r) =>
        r.code !== code
          ? r
          : { ...r, disabled_resources: on ? [] : pages.filter((p) => !p.always_on).map((p) => p.key) },
      ),
    );
  };

  const toggleOpen = (code) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  const missing = [...new Set(Object.values(warnings).flat())];
  const cycleLabel = t(`perCycle_${totals.cycle}`);

  if (loading) {
    return (
      <div className="flex min-h-24 items-center justify-center">
        <Spin />
      </div>
    );
  }
  if (!catalog.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("empty")} />;

  return (
    <div className="flex flex-col gap-2">
      {catalog.map((mod) => {
        const code = String(mod.code);
        const row = rowOf(code);
        const chosen = Boolean(row);
        const isCore = code === CORE_MODULE_CODE || Boolean(mod.is_core);
        const pages = Array.isArray(mod.pages) ? mod.pages : [];
        const onCount = row ? pages.filter((p) => !row.disabled_resources.includes(p.key)).length : 0;
        const price = Number(totals.cycle === "yearly" ? mod.yearly_price : mod.monthly_price) || 0;
        const expanded = open.has(code) && chosen;

        return (
          <div
            key={code}
            className="rounded-md"
            style={{ border: `1px solid ${chosen ? token.colorPrimaryBorder : token.colorBorderSecondary}` }}
          >
            <div className="flex flex-wrap items-center gap-2 px-3 py-2">
              <Checkbox
                checked={chosen}
                disabled={disabled || isCore}
                onChange={(e) => toggleModule(code, e.target.checked)}
              >
                <span className="font-medium">{String(mod.name ?? code)}</span>
              </Checkbox>
              {isCore ? <Tag className="!m-0">{t("typeCore")}</Tag> : null}
              <span className="flex-1" />
              <Typography.Text type="secondary" className="text-xs">
                {price > 0 ? `${formatTenantMoney(price)} ${mod.currency ?? ""} ${cycleLabel}` : t("free")}
              </Typography.Text>
              {chosen && pages.length ? (
                <Button
                  size="small"
                  type="text"
                  icon={expanded ? <DownOutlined /> : <RightOutlined />}
                  onClick={() => toggleOpen(code)}
                >
                  {t("pagesCount", { on: onCount, total: pages.length })}
                </Button>
              ) : null}
            </div>
            {expanded ? (
              <div className="px-3 pb-3" style={{ borderTop: `1px solid ${token.colorBorderSecondary}` }}>
                <div className="flex justify-end gap-2 py-1">
                  <Button size="small" type="link" disabled={disabled} onClick={() => setAllPages(code, true, pages)}>
                    {t("allPagesOn")}
                  </Button>
                  <Button size="small" type="link" disabled={disabled} onClick={() => setAllPages(code, false, pages)}>
                    {t("allPagesOff")}
                  </Button>
                </div>
                <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                  {pages.map((page) => (
                    <Checkbox
                      key={page.key}
                      checked={!row.disabled_resources.includes(page.key)}
                      disabled={disabled || page.always_on}
                      onChange={(e) => togglePage(code, page.key, e.target.checked)}
                    >
                      <span className={warnings[page.key] ? "text-[var(--ant-color-warning-text)]" : undefined}>
                        {pageLabel(page.key)}
                      </span>
                    </Checkbox>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}

      {missing.length ? (
        <Alert
          type="warning"
          showIcon
          title={t("warningsTitle")}
          description={
            <ul className="m-0 list-disc ps-4">
              {Object.entries(warnings).map(([page, needs]) => (
                <li key={page}>
                  {t("warningLine", { page: pageLabel(page), needs: needs.map(pageLabel).join(", ") })}
                </li>
              ))}
            </ul>
          }
          action={
            disabled ? null : (
              <Button size="small" onClick={() => emit(enableModulePages(selection, missing))}>
                {t("addMissingPages")}
              </Button>
            )
          }
        />
      ) : null}

      {plan ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2"
          style={{ background: token.colorFillQuaternary }}
        >
          <Typography.Text type="secondary" className="text-xs">
            {t("totalHint", { plan: String(plan.name ?? ""), cycle: cycleLabel })}
          </Typography.Text>
          <Typography.Text strong>
            {totals.totals.map((x) => `${formatTenantMoney(x.amount)} ${x.currency}`).join(" + ")}
          </Typography.Text>
          {totals.mismatch ? (
            <Typography.Text type="warning" className="w-full text-xs">
              {t("currencyMismatch")}
            </Typography.Text>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
