"use client";

import { AnnouncementAlert } from "@/features/announcements";
import { useCentralPlanOptions } from "@/features/central/plans/components/PlanSelect";
import { fetchCentralTenants } from "@/features/central/tenants/api/tenants.api";
import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import dayjs from "@/lib/dayjs";
import { applyApiFieldErrors } from "@/lib/drawer/applyApiFieldErrors";
import { formatTenantDateTime } from "@/lib/tenant-format";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, App, Button, DatePicker, Divider, Drawer, Form, Input, Radio, Segmented, Select, Space, Switch, Typography } from "antd";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { createCentralAnnouncement, updateCentralAnnouncement } from "../api/announcements.api";

const TENANT_SEARCH_LIMIT = 20;
const TYPES = ["info", "success", "warning", "critical"];

/** @param {Record<string, any> | null | undefined} r */
function toFormValues(r) {
  return {
    title_en: r?.title_en ?? "",
    title_ar: r?.title_ar ?? "",
    body_en: r?.body_en ?? "",
    body_ar: r?.body_ar ?? "",
    type: r?.type ?? "info",
    audience: r?.audience ?? "all",
    plan_ids: Array.isArray(r?.plan_ids) ? r.plan_ids.map(Number) : [],
    tenant_ids: Array.isArray(r?.tenant_ids) ? r.tenant_ids.map(String) : [],
    user_scope: r?.user_scope ?? "everyone",
    link_url: r?.link_url ?? "",
    link_label_en: r?.link_label_en ?? "",
    link_label_ar: r?.link_label_ar ?? "",
    is_dismissible: r ? Boolean(r.is_dismissible) : true,
    starts_at: r?.starts_at ? dayjs(r.starts_at) : null,
    ends_at: r?.ends_at ? dayjs(r.ends_at) : null,
    send_email: Boolean(r?.send_email),
  };
}

/** @param {Record<string, any>} v */
function toBody(v, isPublished) {
  const text = (x) => (typeof x === "string" && x.trim() ? x.trim() : null);
  return {
    title_en: text(v.title_en),
    title_ar: text(v.title_ar),
    body_en: text(v.body_en),
    body_ar: text(v.body_ar),
    type: v.type,
    audience: v.audience,
    plan_ids: v.audience === "plans" ? v.plan_ids ?? [] : null,
    tenant_ids: v.audience === "selected" ? v.tenant_ids ?? [] : null,
    user_scope: v.user_scope,
    link_url: text(v.link_url),
    link_label_en: text(v.link_label_en),
    link_label_ar: text(v.link_label_ar),
    is_dismissible: Boolean(v.is_dismissible),
    is_published: isPublished,
    starts_at: v.starts_at ? v.starts_at.toISOString() : null,
    ends_at: v.ends_at ? v.ends_at.toISOString() : null,
    send_email: Boolean(v.send_email),
  };
}

/**
 * Create / edit a central announcement, with a live preview of the tenant banner.
 *
 * @param {{
 *   open: boolean;
 *   record: Record<string, any> | null;
 *   readOnly?: boolean;
 *   onClose: () => void;
 *   onSaved: (saved: Record<string, any>) => void;
 * }} props
 */
export default function AnnouncementFormDrawer({ open, record, readOnly = false, onClose, onSaved }) {
  const t = useTranslations("CentralAnnouncements");
  const tApiErrors = useTranslations("ApiErrors");
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [tenantSearch, setTenantSearch] = useState("");
  const [previewLocale, setPreviewLocale] = useState("en");
  const isEdit = Boolean(record?.id);
  const isPublished = Boolean(record?.is_published);

  useEffect(() => {
    if (open) form.setFieldsValue(toFormValues(record));
  }, [open, record, form]);

  const audience = Form.useWatch("audience", form);
  const selectedTenantIds = Form.useWatch("tenant_ids", form);
  const values = Form.useWatch([], form);

  const { plans, isPending: plansPending } = useCentralPlanOptions();
  const planOptions = useMemo(() => plans.map((p) => ({ value: Number(p.id), label: String(p.name) })), [plans]);

  const tenantsQuery = useQuery({
    queryKey: ["central", "tenants", "announcement-picker", tenantSearch],
    queryFn: () => fetchCentralTenants({ search: tenantSearch || undefined, per_page: TENANT_SEARCH_LIMIT }),
    enabled: open && audience === "selected",
  });
  const tenantOptions = useMemo(() => {
    const rows = Array.isArray(tenantsQuery.data?.rows) ? tenantsQuery.data.rows : [];
    const options = rows.map((r) => ({ value: String(r.id), label: r.name ? `${r.name} (${r.id})` : String(r.id) }));
    const known = new Set(options.map((o) => o.value));
    for (const id of Array.isArray(selectedTenantIds) ? selectedTenantIds : []) {
      if (!known.has(String(id))) options.push({ value: String(id), label: String(id) });
    }
    return options;
  }, [tenantsQuery.data, selectedTenantIds]);

  const save = useMutation({
    mutationFn: ({ body }) => (isEdit ? updateCentralAnnouncement(record.id, body) : createCentralAnnouncement(body)),
    onSuccess: (saved, { publish }) => {
      message.success(publish && !isPublished ? t("publishedMsg") : t("savedMsg"));
      onSaved(saved);
    },
    onError: (err) => {
      if (!applyApiFieldErrors(form, err)) message.error(getLocalizedApiErrorMessage(tApiErrors, err) || t("saveError"));
    },
  });

  const submit = async (publish) => {
    try {
      const v = await form.validateFields();
      save.mutate({ body: toBody(v, publish), publish });
    } catch {
      // field errors are shown on the form
    }
  };

  const preview = useMemo(() => toBody(values ?? {}, false), [values]);
  const hasPreviewText = Boolean(preview.title_en || preview.title_ar || preview.body_en || preview.body_ar);

  const footer = readOnly ? null : (
    <div className="flex justify-end gap-2">
      <Button onClick={onClose}>{t("cancel")}</Button>
      {isPublished ? (
        <Button type="primary" loading={save.isPending} onClick={() => submit(true)}>
          {t("save")}
        </Button>
      ) : (
        <>
          <Button loading={save.isPending && save.variables?.publish === false} onClick={() => submit(false)}>
            {t("saveDraft")}
          </Button>
          <Button type="primary" loading={save.isPending && save.variables?.publish === true} onClick={() => submit(true)}>
            {t("publish")}
          </Button>
        </>
      )}
    </div>
  );

  return (
    <Drawer
      title={readOnly ? t("drawerView") : isEdit ? t("drawerEdit") : t("drawerCreate")}
      open={open}
      onClose={onClose}
      size={720}
      destroyOnHidden
      footer={footer}
    >
      <Form form={form} layout="vertical" requiredMark={false} disabled={readOnly}>
        <Typography.Text strong>{t("sectionMessage")}</Typography.Text>
        <div className="mt-2 grid gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="title_en"
            label={t("fieldTitleEn")}
            dependencies={["title_ar"]}
            rules={[
              ({ getFieldValue }) => ({
                validator(_r, v) {
                  return v?.trim() || getFieldValue("title_ar")?.trim()
                    ? Promise.resolve()
                    : Promise.reject(new Error(t("titleRequired")));
                },
              }),
            ]}
          >
            <Input maxLength={150} />
          </Form.Item>
          <Form.Item name="title_ar" label={t("fieldTitleAr")} dependencies={["title_en"]}>
            <Input maxLength={150} dir="rtl" />
          </Form.Item>
          <Form.Item name="body_en" label={t("fieldBodyEn")}>
            <Input.TextArea rows={3} maxLength={2000} showCount />
          </Form.Item>
          <Form.Item name="body_ar" label={t("fieldBodyAr")}>
            <Input.TextArea rows={3} maxLength={2000} showCount dir="rtl" />
          </Form.Item>
        </div>

        <Form.Item name="type" label={t("fieldType")}>
          <Radio.Group optionType="button" options={TYPES.map((v) => ({ value: v, label: t(`type_${v}`) }))} />
        </Form.Item>

        <Form.Item name="link_url" label={t("fieldLink")} extra={t("fieldLinkHint")}>
          <Input maxLength={500} placeholder="https://… or /sales/invoices" />
        </Form.Item>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="link_label_en" label={t("fieldLinkLabelEn")}>
            <Input maxLength={60} placeholder={t("readMorePlaceholder")} />
          </Form.Item>
          <Form.Item name="link_label_ar" label={t("fieldLinkLabelAr")}>
            <Input maxLength={60} dir="rtl" />
          </Form.Item>
        </div>

        <Divider className="!my-3" />
        <Typography.Text strong>{t("sectionAudience")}</Typography.Text>
        <Form.Item name="audience" label={t("fieldAudience")} className="!mt-2">
          <Radio.Group
            options={[
              { value: "all", label: t("audienceAll") },
              { value: "plans", label: t("audiencePlans") },
              { value: "selected", label: t("audienceSelected") },
            ]}
          />
        </Form.Item>
        {audience === "plans" ? (
          <Form.Item
            name="plan_ids"
            label={t("fieldPlans")}
            rules={[{ required: true, type: "array", min: 1, message: t("plansRequired") }]}
          >
            <Select mode="multiple" allowClear loading={plansPending} options={planOptions} showSearch={{ optionFilterProp: "label" }} />
          </Form.Item>
        ) : null}
        {audience === "selected" ? (
          <Form.Item
            name="tenant_ids"
            label={t("fieldTenants")}
            rules={[{ required: true, type: "array", min: 1, message: t("tenantsRequired") }]}
          >
            <Select
              mode="multiple"
              allowClear
              showSearch={{ filterOption: false, onSearch: setTenantSearch }}
              loading={tenantsQuery.isFetching}
              options={tenantOptions}
              placeholder={t("tenantsPlaceholder")}
            />
          </Form.Item>
        ) : null}
        <Form.Item name="user_scope" label={t("fieldUserScope")}>
          <Radio.Group
            options={[
              { value: "everyone", label: t("scopeEveryone") },
              { value: "admins", label: t("scopeAdmins") },
            ]}
          />
        </Form.Item>

        <Divider className="!my-3" />
        <Typography.Text strong>{t("sectionWhen")}</Typography.Text>
        <div className="mt-2 grid gap-x-4 sm:grid-cols-2">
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
        <Space orientation="vertical" size={0} className="w-full">
          <Form.Item name="is_dismissible" label={t("fieldDismissible")} valuePropName="checked" extra={t("fieldDismissibleHint")}>
            <Switch />
          </Form.Item>
          <Form.Item name="send_email" label={t("fieldSendEmail")} valuePropName="checked" extra={t("fieldSendEmailHint")}>
            <Switch disabled={readOnly || Boolean(record?.emailed_at)} />
          </Form.Item>
          {record?.emailed_at ? (
            <Alert
              type="info"
              showIcon
              className="!mb-4"
              title={t("emailSentAt", {
                time: formatTenantDateTime(record.emailed_at),
                sent: Number(record.email_sent_count ?? 0),
                failed: Number(record.email_failed_count ?? 0),
              })}
            />
          ) : null}
        </Space>

        <Divider className="!my-3" />
        <div className="mb-2 flex items-center justify-between gap-2">
          <Typography.Text strong>{t("sectionPreview")}</Typography.Text>
          <Segmented
            size="small"
            value={previewLocale}
            onChange={setPreviewLocale}
            options={[
              { value: "en", label: "English" },
              { value: "ar", label: "العربية" },
            ]}
          />
        </div>
        {hasPreviewText ? (
          <div dir={previewLocale === "ar" ? "rtl" : "ltr"}>
            <AnnouncementAlert item={preview} locale={previewLocale} onClose={preview.is_dismissible ? () => {} : undefined} />
          </div>
        ) : (
          <Typography.Text type="secondary">{t("previewEmpty")}</Typography.Text>
        )}
      </Form>
    </Drawer>
  );
}
