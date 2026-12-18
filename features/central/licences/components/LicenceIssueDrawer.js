"use client";

import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import dayjs from "@/lib/dayjs";
import { applyApiFieldErrors } from "@/lib/drawer/applyApiFieldErrors";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Checkbox,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  Segmented,
  Select,
  Spin,
  Typography,
} from "antd";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  CENTRAL_LICENCE_OPTIONS_QUERY_KEY,
  fetchCentralLicenceOptions,
  issueCentralLicence,
} from "../api/licences.api";

/**
 * Central → Licences → New / Renew: sign a licence file for a shop install.
 * The licence decides the shop's modules (none ticked = every module).
 *
 * @param {{
 *   open: boolean;
 *   from: Record<string, any> | null;  previous licence when renewing (same ID, company, modules)
 *   onClose: () => void;
 *   onIssued: (issued: Record<string, any>) => void;
 * }} props
 */
export default function LicenceIssueDrawer({ open, from, onClose, onIssued }) {
  const t = useTranslations("CentralLicences");
  const tApiErrors = useTranslations("ApiErrors");
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const options = useQuery({
    queryKey: CENTRAL_LICENCE_OPTIONS_QUERY_KEY,
    queryFn: fetchCentralLicenceOptions,
    enabled: open,
  });

  const issue = useMutation({
    mutationFn: issueCentralLicence,
    onSuccess: (issued) => {
      message.success(t("issuedMsg"));
      onIssued(issued);
    },
    onError: (err) => {
      if (!applyApiFieldErrors(form, err))
        message.error(
          getLocalizedApiErrorMessage(tApiErrors, err) || t("issueError"),
        );
    },
  });

  const footer = (
    <div className="flex justify-end gap-2">
      <Button onClick={onClose}>{t("cancel")}</Button>
      <Button
        type="primary"
        htmlType="submit"
        form="licence-issue-form"
        loading={issue.isPending}
        disabled={!options.isSuccess}
      >
        {t("issue")}
      </Button>
    </div>
  );

  return (
    <Drawer
      title={from ? t("drawerRenew") : t("drawerCreate")}
      open={open}
      onClose={onClose}
      size={640}
      destroyOnHidden
      footer={footer}
    >
      {options.isSuccess ? (
        <LicenceIssueForm
          key={from?.id ?? "new"}
          form={form}
          from={from}
          modules={options.data.modules}
          companies={options.data.companies}
          onSubmit={(body) => issue.mutate(body)}
        />
      ) : (
        <div className="flex min-h-40 items-center justify-center">
          <Spin />
        </div>
      )}
    </Drawer>
  );
}

/**
 * @param {{
 *   form: import("antd").FormInstance;
 *   from: Record<string, any> | null;
 *   modules: { code: string, name: string }[];
 *   companies: { id: string, name: string }[];
 *   onSubmit: (body: Record<string, unknown>) => void;
 * }} props
 */
function LicenceIssueForm({ form, from, modules, companies, onSubmit }) {
  const t = useTranslations("CentralLicences");
  const previous = Array.isArray(from?.modules) ? from.modules : [];
  const [kind, setKind] = useState(
    /** @type {"shop" | "cloud"} */ (
      from && companies.some((c) => c.id === from.installation_id)
        ? "cloud"
        : "shop"
    ),
  );
  const [allModules, setAllModules] = useState(previous.length === 0);

  return (
    <Form
      id="licence-issue-form"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{
        installation_id: from?.installation_id ?? "",
        company: from?.company ?? "",
        modules: previous,
        expires_on: dayjs().add(1, "year"),
        grace_days: from?.grace_days ?? 14,
        max_users: from?.max_users ?? null,
        max_branches: from?.max_branches ?? null,
        notes: "",
      }}
      onFinish={(v) =>
        onSubmit({
          installation_id: String(v.installation_id).trim(),
          company: v.company?.trim() || null,
          modules: allModules ? [] : (v.modules ?? []),
          expires_on: v.expires_on.format("YYYY-MM-DD"),
          grace_days: v.grace_days ?? 0,
          max_users: v.max_users || null,
          max_branches: v.max_branches || null,
          notes: v.notes?.trim() || null,
        })
      }
    >
      <Typography.Text strong>{t("sectionWho")}</Typography.Text>
      <Segmented
        block
        className="!mb-3 !mt-2"
        value={kind}
        onChange={(value) => {
          setKind(/** @type {"shop" | "cloud"} */ (value));
          form.setFieldsValue({ installation_id: "", company: "" });
        }}
        options={[
          { value: "shop", label: t("kindShop") },
          { value: "cloud", label: t("kindCloud") },
        ]}
      />
      {kind === "cloud" ? (
        <Form.Item
          name="installation_id"
          label={t("fieldCompany")}
          tooltip={t("fieldCloudHint")}
          rules={[{ required: true, message: t("required") }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder={t("pickCompany")}
            options={companies.map((c) => ({
              value: c.id,
              label: `${c.name} (${c.id})`,
            }))}
            onChange={(id) =>
              form.setFieldValue(
                "company",
                companies.find((c) => c.id === id)?.name ?? "",
              )
            }
          />
        </Form.Item>
      ) : (
        <>
          <Form.Item
            name="installation_id"
            label={t("fieldInstallationId")}
            tooltip={t("fieldInstallationIdHint")}
            rules={[
              { required: true, message: t("required") },
              {
                pattern: /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
                message: t("badInstallationId"),
              },
            ]}
          >
            <Input
              className="font-mono"
              placeholder="shopk7m2q9x4pa"
              maxLength={63}
            />
          </Form.Item>
          <Form.Item
            name="company"
            label={t("fieldCompanyName")}
            rules={[{ required: true, message: t("required") }]}
          >
            <Input maxLength={150} />
          </Form.Item>
        </>
      )}
      {kind === "cloud" ? (
        <Form.Item name="company" hidden>
          <Input />
        </Form.Item>
      ) : null}

      <Typography.Text strong>{t("sectionModules")}</Typography.Text>
      <div className="mb-2 mt-2">
        <Checkbox
          checked={allModules}
          onChange={(e) => setAllModules(e.target.checked)}
        >
          {t("allModules")}
        </Checkbox>
      </div>
      {!allModules ? (
        <Form.Item
          name="modules"
          rules={[
            {
              required: true,
              type: "array",
              min: 1,
              message: t("pickModules"),
            },
          ]}
        >
          <Checkbox.Group className="grid w-full gap-2 sm:grid-cols-2">
            {modules.map((m) => (
              <Checkbox key={m.code} value={m.code}>
                {m.name}
              </Checkbox>
            ))}
          </Checkbox.Group>
        </Form.Item>
      ) : null}
      <Alert type="info" showIcon className="!mb-4" title={t("coreAlwaysOn")} />

      <Typography.Text strong>{t("sectionPeriod")}</Typography.Text>
      <div className="mt-2 grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="expires_on"
          label={t("fieldEndsOn")}
          rules={[{ required: true, message: t("required") }]}
        >
          <DatePicker
            className="w-full"
            disabledDate={(d) =>
              d && d.isBefore(dayjs().add(1, "day").startOf("day"))
            }
          />
        </Form.Item>
        <Form.Item
          name="grace_days"
          label={t("fieldGrace")}
          tooltip={t("fieldGraceHint")}
        >
          <InputNumber className="!w-full" min={0} max={90} />
        </Form.Item>
      </div>

      <Typography.Text strong>{t("sectionLimits")}</Typography.Text>
      <div className="mt-2 grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="max_users"
          label={t("fieldMaxUsers")}
          tooltip={t("fieldLimitsHint")}
        >
          <InputNumber
            className="!w-full"
            min={1}
            max={100000}
            placeholder={t("noLimit")}
          />
        </Form.Item>
        <Form.Item
          name="max_branches"
          label={t("fieldMaxBranches")}
          tooltip={t("fieldLimitsHint")}
        >
          <InputNumber
            className="!w-full"
            min={1}
            max={10000}
            placeholder={t("noLimit")}
          />
        </Form.Item>
      </div>
      <Form.Item name="notes" label={t("fieldNotes")}>
        <Input.TextArea rows={2} maxLength={500} />
      </Form.Item>
    </Form>
  );
}
