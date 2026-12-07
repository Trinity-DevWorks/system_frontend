"use client";

import { Divider, Form, Input, InputNumber, Select, Switch, Typography } from "antd";
import { BILLING_CYCLES } from "../../utils/planDrawerUtils";

/**
 * A plan (e.g. Basic / Pro / Pro+) sets limits and a base price only. Modules are chosen per tenant
 * (tenant drawer → Modules) and priced per module (Modules page).
 *
 * @param {{
 *   form: import("antd").FormInstance;
 *   readOnly: boolean;
 *   t: (key: string, values?: Record<string, unknown>) => string;
 * }} props
 */
export default function PlanDrawerForm({ form, readOnly, t }) {
  const emailEnabled = Form.useWatch("email_enabled", form);

  const limitItem = (name, label) => (
    <Form.Item name={name} label={label} rules={[{ type: "integer", min: 0, message: t("fieldLimitInvalid") }]}>
      <InputNumber className="!w-full" min={0} precision={0} placeholder={t("unlimited")} />
    </Form.Item>
  );

  return (
    <Form form={form} layout="vertical" requiredMark={readOnly ? false : "optional"} disabled={readOnly}>
      <Form.Item
        name="name"
        label={t("fieldName")}
        rules={[
          { required: true, whitespace: true, message: t("fieldNameRequired") },
          { max: 100, message: t("fieldNameMax") },
        ]}
      >
        <Input autoComplete="off" />
      </Form.Item>
      <Form.Item name="description" label={t("fieldDescription")}>
        <Input.TextArea rows={2} allowClear maxLength={1000} />
      </Form.Item>

      <div className="grid gap-x-4 sm:grid-cols-3">
        <Form.Item
          name="price"
          label={t("fieldPrice")}
          rules={[{ required: true, message: t("fieldPriceRequired") }]}
        >
          <InputNumber className="!w-full" min={0} precision={2} step={1} />
        </Form.Item>
        <Form.Item
          name="currency"
          label={t("fieldCurrency")}
          normalize={(v) => (typeof v === "string" ? v.toUpperCase() : v)}
          rules={[
            { required: true, message: t("fieldCurrencyRequired") },
            { pattern: /^[A-Za-z]{3}$/, message: t("fieldCurrencyInvalid") },
          ]}
        >
          <Input maxLength={3} autoComplete="off" placeholder="USD" />
        </Form.Item>
        <Form.Item name="billing_cycle" label={t("fieldBillingCycle")} rules={[{ required: true }]}>
          <Select options={BILLING_CYCLES.map((c) => ({ value: c, label: t(`cycle_${c}`) }))} />
        </Form.Item>
      </div>

      <Divider titlePlacement="start" className="!mt-1">
        {t("sectionLimits")}
      </Divider>
      <Typography.Paragraph type="secondary" className="!-mt-2 text-xs">
        {t("limitsHint")}
      </Typography.Paragraph>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {limitItem("max_users", t("fieldMaxUsers"))}
        {limitItem("max_branches", t("fieldMaxBranches"))}
        {limitItem("max_warehouses", t("fieldMaxWarehouses"))}
        {limitItem("max_storage_mb", t("fieldMaxStorage"))}
      </div>

      <Divider titlePlacement="start" className="!mt-1">
        {t("sectionEmail")}
      </Divider>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item name="email_enabled" label={t("fieldEmailEnabled")} valuePropName="checked" extra={t("fieldEmailEnabledHint")}>
          <Switch />
        </Form.Item>
        {emailEnabled !== false ? limitItem("max_emails_per_month", t("fieldMaxEmailsPerMonth")) : null}
      </div>

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item name="is_active" label={t("fieldStatus")} valuePropName="checked" extra={t("fieldStatusHint")}>
          <Switch checkedChildren={t("statusActive")} unCheckedChildren={t("statusInactive")} />
        </Form.Item>
        <Form.Item name="sort_order" label={t("fieldSortOrder")}>
          <InputNumber className="!w-full" min={0} precision={0} />
        </Form.Item>
      </div>
    </Form>
  );
}
