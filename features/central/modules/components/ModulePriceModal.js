"use client";

import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { applyApiFieldErrors } from "@/lib/drawer/applyApiFieldErrors";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Form, Input, InputNumber, Modal } from "antd";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { updateCentralModulePrice } from "../api/modules.api";
import { CENTRAL_MODULES_QUERY_KEY } from "../queries/modulesQueryKeys";

/**
 * Edit a module's monthly / yearly price and currency.
 *
 * @param {{ module: Record<string, any> | null, onClose: () => void }} props
 */
export default function ModulePriceModal({ module, onClose }) {
  const t = useTranslations("CentralModules");
  const tApiErrors = useTranslations("ApiErrors");
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm();

  useEffect(() => {
    if (module) {
      form.setFieldsValue({
        monthly_price: Number(module.monthly_price ?? 0),
        yearly_price: Number(module.yearly_price ?? 0),
        currency: module.currency ?? "USD",
      });
    }
  }, [module, form]);

  const save = useMutation({
    mutationFn: (values) =>
      updateCentralModulePrice(String(module.code), {
        monthly_price: Number(values.monthly_price ?? 0),
        yearly_price: Number(values.yearly_price ?? 0),
        currency: String(values.currency ?? "").toUpperCase(),
      }),
    onSuccess: () => {
      message.success(t("priceSaved"));
      queryClient.invalidateQueries({ queryKey: CENTRAL_MODULES_QUERY_KEY });
      // Tenants show their price summary.
      queryClient.invalidateQueries({ queryKey: ["central", "tenants"] });
      onClose();
    },
    onError: (err) => {
      if (!applyApiFieldErrors(form, err)) message.error(getLocalizedApiErrorMessage(tApiErrors, err) || t("priceSaveError"));
    },
  });

  return (
    <Modal
      open={Boolean(module)}
      title={t("priceTitle", { name: String(module?.name ?? "") })}
      okText={t("save")}
      cancelText={t("cancel")}
      confirmLoading={save.isPending}
      onOk={() => form.validateFields().then((v) => save.mutate(v)).catch(() => {})}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        <div className="grid gap-x-4 sm:grid-cols-3">
          <Form.Item name="monthly_price" label={t("colMonthlyPrice")} rules={[{ required: true }]}>
            <InputNumber className="!w-full" min={0} precision={2} />
          </Form.Item>
          <Form.Item name="yearly_price" label={t("colYearlyPrice")} rules={[{ required: true }]}>
            <InputNumber className="!w-full" min={0} precision={2} />
          </Form.Item>
          <Form.Item
            name="currency"
            label={t("colCurrency")}
            normalize={(v) => (typeof v === "string" ? v.toUpperCase() : v)}
            rules={[{ required: true, pattern: /^[A-Za-z]{3}$/, message: t("currencyInvalid") }]}
          >
            <Input maxLength={3} placeholder="USD" />
          </Form.Item>
        </div>
        <div className="text-xs text-[var(--ant-color-text-secondary)]">{t("priceHint")}</div>
      </Form>
    </Modal>
  );
}
