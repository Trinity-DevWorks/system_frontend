"use client";

import { fetchCentralUserNames } from "@/features/central/users/api/users.api";
import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { applyApiFieldErrors } from "@/lib/drawer/applyApiFieldErrors";
import { formatTenantDateTime } from "@/lib/tenant-format";
import { MailOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Card, Form, Select, Spin, Switch, Typography } from "antd";
import { useEffect, useMemo } from "react";
import { fetchHealthAlerts, sendTestHealthAlert, updateHealthAlerts } from "../api/systemHealth.api";
import { CENTRAL_HEALTH_ALERTS_QUERY_KEY } from "../queries/systemHealthQueryKeys";

const REMINDER_CHOICES = [0, 1, 3, 6, 12, 24];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** @param {Record<string, any> | undefined} d */
function toFormValues(d) {
  return {
    is_enabled: Boolean(d?.is_enabled),
    recipient_user_ids: Array.isArray(d?.recipient_user_ids) ? d.recipient_user_ids.map(String) : [],
    extra_emails: Array.isArray(d?.extra_emails) ? d.extra_emails : [],
    notify_recovery: d ? Boolean(d.notify_recovery) : true,
    reminder_hours: Number(d?.reminder_hours ?? 6),
  };
}

/**
 * System health → Email alerts: who is emailed when a check turns red (checked every 5 minutes).
 *
 * @param {{
 *   canEdit: boolean;
 *   t: (key: string, values?: Record<string, unknown>) => string;
 *   tApiErrors: (key: string) => string;
 * }} props
 */
export default function HealthAlertsCard({ canEdit, t, tApiErrors }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm();

  const query = useQuery({ queryKey: CENTRAL_HEALTH_ALERTS_QUERY_KEY, queryFn: fetchHealthAlerts });
  const data = query.data;

  const usersQuery = useQuery({ queryKey: ["central", "users", "names"], queryFn: fetchCentralUserNames });
  const userOptions = useMemo(
    () =>
      (Array.isArray(usersQuery.data) ? usersQuery.data : [])
        .filter((u) => u?.is_active !== false)
        .map((u) => ({ value: String(u.id), label: u.email ? `${u.name} (${u.email})` : String(u.name) })),
    [usersQuery.data],
  );

  useEffect(() => {
    if (data) form.setFieldsValue(toFormValues(data));
  }, [data, form]);

  const save = useMutation({
    mutationFn: (values) =>
      updateHealthAlerts({
        ...values,
        is_enabled: Boolean(values.is_enabled),
        notify_recovery: Boolean(values.notify_recovery),
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(CENTRAL_HEALTH_ALERTS_QUERY_KEY, saved);
      message.success(t("alertsSaved"));
    },
    onError: (err) => {
      if (!applyApiFieldErrors(form, err)) message.error(getLocalizedApiErrorMessage(tApiErrors, err) || t("alertsSaveError"));
    },
  });

  const test = useMutation({
    mutationFn: sendTestHealthAlert,
    onSuccess: (r) => message.success(t("alertsTestSent", { count: Number(r?.sent ?? 0) })),
    onError: (err) => message.error(getLocalizedApiErrorMessage(tApiErrors, err) || t("alertsTestError")),
  });

  const redChecks = Array.isArray(data?.red_checks) ? data.red_checks : [];

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <MailOutlined />
          {t("alertsTitle")}
        </span>
      }
      size="small"
    >
      {query.isPending ? (
        <div className="flex min-h-24 items-center justify-center">
          <Spin />
        </div>
      ) : query.isError ? (
        <Alert type="error" showIcon title={getLocalizedApiErrorMessage(tApiErrors, query.error) || t("loadError")} />
      ) : (
        <div className="flex flex-col gap-3">
          <Typography.Text type="secondary" className="text-xs">
            {t("alertsHint")}
          </Typography.Text>
          {!data?.mailbox_ready ? <Alert type="warning" showIcon title={t("alertsMailboxNotReady")} /> : null}
          {data?.is_enabled ? (
            <Typography.Text type="secondary" className="text-xs">
              {[
                data.last_checked_at ? t("alertsLastChecked", { time: formatTenantDateTime(data.last_checked_at) }) : t("alertsNotCheckedYet"),
                data.last_alert_at ? t("alertsLastSent", { time: formatTenantDateTime(data.last_alert_at) }) : null,
                redChecks.length ? t("alertsRedNow", { list: redChecks.map((c) => t(`check_${c.key}`)).join(", ") }) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Typography.Text>
          ) : null}

          <Form form={form} layout="vertical" disabled={!canEdit} requiredMark={false} onFinish={(v) => save.mutate(v)}>
            <Form.Item name="is_enabled" label={t("alertsEnabled")} valuePropName="checked">
              <Switch />
            </Form.Item>
            <div className="grid gap-x-4 md:grid-cols-2">
              <Form.Item name="recipient_user_ids" label={t("alertsRecipients")} extra={t("alertsRecipientsHint")}>
                <Select
                  mode="multiple"
                  allowClear
                  loading={usersQuery.isPending}
                  options={userOptions}
                  showSearch={{ optionFilterProp: "label" }}
                  placeholder={t("alertsRecipientsPlaceholder")}
                />
              </Form.Item>
              <Form.Item
                name="extra_emails"
                label={t("alertsExtraEmails")}
                extra={t("alertsExtraEmailsHint")}
                rules={[
                  {
                    validator(_r, value) {
                      const bad = (Array.isArray(value) ? value : []).find((e) => !EMAIL_RE.test(String(e).trim()));
                      return bad ? Promise.reject(new Error(t("alertsBadEmail", { email: bad }))) : Promise.resolve();
                    },
                  },
                ]}
              >
                <Select mode="tags" tokenSeparators={[",", " ", ";"]} open={false} placeholder="ops@company.com" />
              </Form.Item>
              <Form.Item name="reminder_hours" label={t("alertsReminder")}>
                <Select
                  options={REMINDER_CHOICES.map((h) => ({
                    value: h,
                    label: h === 0 ? t("alertsReminderNever") : t("alertsReminderEvery", { hours: h }),
                  }))}
                />
              </Form.Item>
              <Form.Item name="notify_recovery" label={t("alertsRecovery")} valuePropName="checked">
                <Switch />
              </Form.Item>
            </div>
            {canEdit ? (
              <div className="flex flex-wrap justify-end gap-2">
                <Button onClick={() => test.mutate()} loading={test.isPending} disabled={!data?.mailbox_ready}>
                  {t("alertsTest")}
                </Button>
                <Button type="primary" htmlType="submit" loading={save.isPending}>
                  {t("alertsSave")}
                </Button>
              </div>
            ) : null}
          </Form>
        </div>
      )}
    </Card>
  );
}
