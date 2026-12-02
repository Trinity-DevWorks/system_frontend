"use client";

import TenantNumberInput from "@/shared/components/inputs/TenantNumberInput";
import { Form, Input, Switch } from "antd";

/**
 * @param {{
 *   form: import("antd").FormInstance;
 *   readOnly: boolean;
 *   mode: "create" | "edit" | "view";
 *   systemRole: boolean;
 *   ownerRole?: boolean;
 *   t: (key: string) => string;
 * }} props
 */
export default function RoleDrawerForm({ form, readOnly, mode, systemRole, ownerRole = false, t }) {
  const nameDisabled = readOnly || (mode === "edit" && systemRole);

  return (
    <Form form={form} layout="vertical" requiredMark={readOnly ? false : "optional"} disabled={readOnly}>
      <Form.Item
        name="name"
        label={t("fieldName")}
        rules={[
          { required: true, message: t("fieldNameRequired") },
          { max: 100, message: t("fieldNameMax") },
        ]}
        extra={ownerRole ? t("fieldOwnerImmutableHint") : systemRole ? t("fieldNameSystemHint") : undefined}
      >
        <Input autoComplete="off" disabled={nameDisabled || undefined} />
      </Form.Item>
      <Form.Item name="description" label={t("fieldDescription")}>
        <Input.TextArea rows={2} allowClear />
      </Form.Item>
      <Form.Item name="max_discount_percent" label={t("fieldMaxDiscount")} extra={t("fieldMaxDiscountHint")}>
        <TenantNumberInput kind="percent" min={0} max={100} style={{ width: 160 }} placeholder={t("fieldMaxDiscountPlaceholder")} addonAfter="%" />
      </Form.Item>
      <Form.Item name="is_active" label={t("fieldStatus")} valuePropName="checked">
        <Switch checkedChildren={t("statusActive")} unCheckedChildren={t("statusInactive")} />
      </Form.Item>
    </Form>
  );
}
