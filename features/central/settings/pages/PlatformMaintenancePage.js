"use client";

import { fetchCentralTenants } from "@/features/central/tenants/api/tenants.api";
import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { useCentralResourceAccess } from "@/lib/central-permissions";
import dayjs from "@/lib/dayjs";
import { applyApiFieldErrors } from "@/lib/drawer/applyApiFieldErrors";
import { formatTenantDateTime } from "@/lib/tenant-format";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Card, DatePicker, Form, Input, Radio, Select, Spin, Switch, Typography } from "antd";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import {
  PLATFORM_MAINTENANCE_QUERY_KEY,
  fetchPlatformMaintenance,
  updatePlatformMaintenance,
} from "../api/platformMaintenance.api";

const TENANT_SEARCH_LIMIT = 20;

/** @param {Record<string, any> | undefined} data */
function toFormValues(data) {
  return {
    is_enabled: Boolean(data?.is_enabled),
    applies_to: data?.applies_to === "selected" ? "selected" : "all",
    tenant_ids: Array.isArray(data?.tenant_ids) ? data.tenant_ids : [],
    message_en: data?.message_en ?? "",
    message_ar: data?.message_ar ?? "",
    starts_at: data?.starts_at ? dayjs(data.starts_at) : null,
    ends_at: data?.ends_at ? dayjs(data.ends_at) : null,
  };
}

/**
 * Central Settings → Maintenance: close all (or chosen) tenants for a planned window, with a message
 * and an optional start (tenants see a warning banner until then) and end (it switches off on its own).
 */
export default function PlatformMaintenancePage() {
  const t = useTranslations("CentralMaintenance");
  const tApiErrors = useTranslations("ApiErrors");
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { canEdit } = useCentralResourceAccess("maintenance");
  const [form] = Form.useForm();
  const [tenantSearch, setTenantSearch] = useState("");

  const query = useQuery({ queryKey: PLATFORM_MAINTENANCE_QUERY_KEY, queryFn: fetchPlatformMaintenance });
  const data = query.data;

  useEffect(() => {
    if (data) form.setFieldsValue(toFormValues(data));
  }, [data, form]);

  const appliesTo = Form.useWatch("applies_to", form);
  const selectedIds = Form.useWatch("tenant_ids", form);

  const tenantsQuery = useQuery({
    queryKey: ["central", "tenants", "maintenance-picker", tenantSearch],
    queryFn: () => fetchCentralTenants({ search: tenantSearch || undefined, per_page: TENANT_SEARCH_LIMIT }),
    enabled: appliesTo === "selected",
  });

  const tenantOptions = useMemo(() => {
    const rows = Array.isArray(tenantsQuery.data?.rows) ? tenantsQuery.data.rows : [];
    const options = rows.map((r) => ({ value: String(r.id), label: r.name ? `${r.name} (${r.id})` : String(r.id) }));
    // Keep chosen tenants visible even when the current search does not return them.
    const known = new Set(options.map((o) => o.value));
    for (const id of Array.isArray(selectedIds) ? selectedIds : []) {
      if (!known.has(String(id))) options.push({ value: String(id), label: String(id) });
    }
    return options;
  }, [tenantsQuery.data, selectedIds]);

  const save = useMutation({
    mutationFn: (values) =>
      updatePlatformMaintenance({
        is_enabled: Boolean(values.is_enabled),
        applies_to: values.applies_to,
        tenant_ids: values.applies_to === "selected" ? values.tenant_ids ?? [] : null,
        message_en: values.message_en || null,
        message_ar: values.message_ar || null,
        starts_at: values.starts_at ? values.starts_at.toISOString() : null,
        ends_at: values.ends_at ? values.ends_at.toISOString() : null,
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(PLATFORM_MAINTENANCE_QUERY_KEY, saved);
      message.success(t("saved"));
    },
    onError: (err) => {
      if (!applyApiFieldErrors(form, err)) {
        message.error(getLocalizedApiErrorMessage(tApiErrors, err) || t("saveError"));
      }
    },
  });

  const state = data?.state ?? "off";
  const stateAlert = {
    off: { type: "success", text: t("stateOff") },
    scheduled: {
      type: "warning",
      text: t("stateScheduled", { time: data?.starts_at ? formatTenantDateTime(data.starts_at) : "" }),
    },
    active: {
      type: "error",
      text: data?.ends_at ? t("stateActiveUntil", { time: formatTenantDateTime(data.ends_at) }) : t("stateActive"),
    },
    ended: { type: "info", text: t("stateEnded") },
  }[state] ?? { type: "info", text: "" };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-auto p-4">
      <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-3">
        <Typography.Title level={4} className="!mb-0">
          {t("title")}
        </Typography.Title>
        <Typography.Text type="secondary">{t("subtitle")}</Typography.Text>

        {query.isPending ? (
          <div className="flex min-h-40 items-center justify-center">
            <Spin />
          </div>
        ) : query.isError ? (
          <Alert type="error" showIcon title={getLocalizedApiErrorMessage(tApiErrors, query.error) || t("loadError")} />
        ) : (
          <>
            <Alert type={stateAlert.type} showIcon title={stateAlert.text} />
            <Card>
              <Form form={form} layout="vertical" disabled={!canEdit} requiredMark={false} onFinish={(v) => save.mutate(v)}>
                <Form.Item name="is_enabled" label={t("fieldEnabled")} valuePropName="checked" extra={t("fieldEnabledHint")}>
                  <Switch checkedChildren={t("on")} unCheckedChildren={t("off")} />
                </Form.Item>

                <Form.Item name="applies_to" label={t("fieldAppliesTo")}>
                  <Radio.Group
                    options={[
                      { value: "all", label: t("appliesAll") },
                      { value: "selected", label: t("appliesSelected") },
                    ]}
                  />
                </Form.Item>

                {appliesTo === "selected" ? (
                  <Form.Item
                    name="tenant_ids"
                    label={t("fieldTenants")}
                    rules={[{ required: true, type: "array", min: 1, message: t("fieldTenantsRequired") }]}
                  >
                    <Select
                      mode="multiple"
                      allowClear
                      showSearch={{ filterOption: false, onSearch: setTenantSearch }}
                      loading={tenantsQuery.isFetching}
                      options={tenantOptions}
                      placeholder={t("fieldTenantsPlaceholder")}
                    />
                  </Form.Item>
                ) : null}

                <div className="grid gap-x-4 sm:grid-cols-2">
                  <Form.Item name="starts_at" label={t("fieldStartsAt")} extra={t("fieldStartsAtHint")}>
                    <DatePicker showTime={{ format: "HH:mm" }} format="YYYY-MM-DD HH:mm" className="!w-full" placeholder={t("startNow")} />
                  </Form.Item>
                  <Form.Item
                    name="ends_at"
                    label={t("fieldEndsAt")}
                    extra={t("fieldEndsAtHint")}
                    dependencies={["starts_at"]}
                    rules={[
                      ({ getFieldValue }) => ({
                        validator(_r, value) {
                          const start = getFieldValue("starts_at");
                          if (value && start && !value.isAfter(start)) return Promise.reject(new Error(t("endAfterStart")));
                          return Promise.resolve();
                        },
                      }),
                    ]}
                  >
                    <DatePicker showTime={{ format: "HH:mm" }} format="YYYY-MM-DD HH:mm" className="!w-full" placeholder={t("noEnd")} />
                  </Form.Item>
                </div>

                <Form.Item name="message_en" label={t("fieldMessageEn")}>
                  <Input.TextArea rows={2} maxLength={500} showCount placeholder={t("messagePlaceholderEn")} />
                </Form.Item>
                <Form.Item name="message_ar" label={t("fieldMessageAr")}>
                  <Input.TextArea rows={2} maxLength={500} showCount dir="rtl" placeholder={t("messagePlaceholderAr")} />
                </Form.Item>

                {canEdit ? (
                  <div className="flex justify-end">
                    <Button type="primary" htmlType="submit" loading={save.isPending}>
                      {t("save")}
                    </Button>
                  </div>
                ) : null}
              </Form>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
