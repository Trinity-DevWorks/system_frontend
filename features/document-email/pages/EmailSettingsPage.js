"use client";

import { useTenantSubscription } from "@/features/settings/queries/subscription";
import { useResourceAccess } from "@/lib/permissions";
import EmailTemplatesCard from "@/shared/components/email/EmailTemplatesCard";
import MailboxSettingsCard from "@/shared/components/email/MailboxSettingsCard";
import { Alert, Typography } from "antd";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  DOCUMENT_EMAIL_TYPES,
  EMAIL_SETTINGS_QUERY_KEY,
  EMAIL_TEMPLATES_QUERY_KEY,
  fetchEmailSettings,
  fetchEmailTemplates,
  resetEmailTemplate,
  saveEmailTemplate,
  sendTestEmail,
  updateEmailSettings,
} from "../api/documentEmail.api";

/** Tenant Settings → Email: the company's own mailbox for documents, and each document's email text. */
export default function EmailSettingsPage() {
  const t = useTranslations("EmailSettings");
  const tDoc = useTranslations("DocumentEmail");
  const access = useResourceAccess("email_settings");
  const readOnly = !access.canEdit;
  // The plan may not include email (or this month's emails may be used up).
  const subscriptionAccess = useResourceAccess("subscription");
  const subscription = useTenantSubscription({ enabled: subscriptionAccess.canView });
  const plan = subscription.data;
  const emailLimit = plan?.limits?.emails_per_month;
  const emailsUsed = Number(plan?.usage?.emails_per_month ?? 0);
  const limitReached = emailLimit != null && emailsUsed >= Number(emailLimit);

  const types = useMemo(
    () => DOCUMENT_EMAIL_TYPES.map((value) => ({ value, label: tDoc(`type_${value}`) })),
    [tDoc],
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-auto p-4">
      <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-3">
        <Typography.Title level={4} className="!mb-0">
          {t("title")}
        </Typography.Title>
        <Typography.Text type="secondary">{t("subtitle")}</Typography.Text>
        {plan?.email_enabled === false ? (
          <Alert type="warning" showIcon title={t("planEmailDisabled")} />
        ) : limitReached ? (
          <Alert type="warning" showIcon title={t("planEmailLimitReached", { max: Number(emailLimit) })} />
        ) : null}
        <MailboxSettingsCard
          namespace="EmailSettings"
          queryKey={EMAIL_SETTINGS_QUERY_KEY}
          fetchSettings={fetchEmailSettings}
          updateSettings={updateEmailSettings}
          sendTest={() => sendTestEmail()}
          readOnly={readOnly}
        />
        <EmailTemplatesCard
          readOnly={readOnly}
          namespace="EmailSettings"
          queryKey={EMAIL_TEMPLATES_QUERY_KEY}
          fetchTemplates={fetchEmailTemplates}
          saveTemplate={saveEmailTemplate}
          resetTemplate={resetEmailTemplate}
          types={types}
        />
      </div>
    </div>
  );
}
