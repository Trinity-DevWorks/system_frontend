"use client";

import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import dayjs from "@/lib/dayjs";
import { formatTenantDateTime } from "@/lib/tenant-format";
import { DesktopOutlined, MobileOutlined, TabletOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Card, Empty, Popconfirm, Spin, Tag, Tooltip, Typography } from "antd";
import { useTranslations } from "next-intl";

const DEVICE_ICONS = { desktop: DesktopOutlined, mobile: MobileOutlined, tablet: TabletOutlined };

/**
 * Active sessions: every device the user is signed in on, with sign-out buttons.
 * - Profile (own sessions): pass `revokeOthers`; "This device" cannot be signed out here.
 * - Users drawer (admin): pass `revokeAll` ("Sign out everywhere").
 * Used by tenant and central (see `@/lib/api/sessions`).
 *
 * @param {{
 *   queryKey: readonly unknown[];
 *   fetchSessions: () => Promise<import("@/lib/api/sessions").UserSession[]>;
 *   revokeSession: (id: number) => Promise<import("@/lib/api/sessions").UserSession[]>;
 *   revokeOthers?: () => Promise<import("@/lib/api/sessions").UserSession[]>;
 *   revokeAll?: () => Promise<import("@/lib/api/sessions").UserSession[]>;
 *   canManage: boolean;
 *   enabled?: boolean;
 *   embedded?: boolean;
 * }} props `embedded` drops the card border (inside a drawer).
 */
export default function SessionsCard({
  queryKey,
  fetchSessions,
  revokeSession,
  revokeOthers,
  revokeAll,
  canManage,
  enabled = true,
  embedded = false,
}) {
  const t = useTranslations("Sessions");
  const tApiErrors = useTranslations("ApiErrors");
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const query = useQuery({ queryKey, queryFn: fetchSessions, enabled });
  const sessions = Array.isArray(query.data) ? query.data : [];
  const otherCount = sessions.filter((s) => !s.is_current).length;

  const onSuccess = (text) => (data) => {
    queryClient.setQueryData(queryKey, data);
    message.success(text);
  };
  const onError = (error) => message.error(getLocalizedApiErrorMessage(tApiErrors, error) || t("actionError"));

  const revokeOne = useMutation({ mutationFn: revokeSession, onSuccess: onSuccess(t("revokedOne")), onError });
  const revokeMany = useMutation({
    mutationFn: () => (revokeOthers ? revokeOthers() : revokeAll ? revokeAll() : Promise.resolve([])),
    onSuccess: onSuccess(revokeOthers ? t("revokedOthers") : t("revokedAll")),
    onError,
  });

  const bulkVisible = canManage && (revokeOthers ? otherCount > 0 : Boolean(revokeAll) && sessions.length > 0);
  const bulkButton = bulkVisible ? (
    <Popconfirm
      title={revokeOthers ? t("confirmOthersTitle") : t("confirmAllTitle")}
      description={revokeOthers ? t("confirmOthersBody") : t("confirmAllBody")}
      okText={t("confirmOk")}
      cancelText={t("confirmCancel")}
      okButtonProps={{ danger: true }}
      onConfirm={() => revokeMany.mutateAsync()}
    >
      <Button danger size="small" loading={revokeMany.isPending}>
        {revokeOthers ? t("revokeOthers") : t("revokeAll")}
      </Button>
    </Popconfirm>
  ) : null;

  const body = query.isPending ? (
    <div className="flex justify-center py-6">
      <Spin />
    </div>
  ) : sessions.length === 0 ? (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("empty")} />
  ) : (
    <div className="flex flex-col divide-y divide-[var(--ant-color-border-secondary)]">
      {sessions.map((s) => {
        const Icon = DEVICE_ICONS[s.device] ?? DesktopOutlined;
        const browser = s.browser ?? t("unknownBrowser");
        const label = s.os ? t("browserOnOs", { browser, os: s.os }) : browser;
        const lastActive = s.last_active_at ? dayjs(s.last_active_at).fromNow() : "—";
        // Own current session ends with Sign out (logout), not from this list.
        const canRevoke = canManage && !(revokeOthers && s.is_current);
        return (
          <div key={s.id} className="flex items-center gap-3 py-3">
            <Icon className="shrink-0 text-xl text-[var(--ant-color-text-secondary)]" />
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Typography.Text strong>{label}</Typography.Text>
                {s.is_current ? (
                  <Tag color="success" className="!m-0">
                    {t("thisDevice")}
                  </Tag>
                ) : null}
              </div>
              <Typography.Text type="secondary" className="block text-xs">
                {[
                  s.ip_address ?? t("unknownIp"),
                  t("signedIn", { date: s.signed_in_at ? formatTenantDateTime(s.signed_in_at) : "—" }),
                ].join(" · ")}
              </Typography.Text>
              <Tooltip title={s.last_active_at ? formatTenantDateTime(s.last_active_at) : undefined}>
                <Typography.Text type="secondary" className="text-xs">
                  {s.is_current && revokeOthers ? t("activeNow") : t("lastActive", { time: lastActive })}
                </Typography.Text>
              </Tooltip>
            </div>
            {canRevoke ? (
              <Popconfirm
                title={t("confirmOneTitle")}
                description={s.is_current ? t("confirmOneCurrentBody") : t("confirmOneBody")}
                okText={t("confirmOk")}
                cancelText={t("confirmCancel")}
                okButtonProps={{ danger: true }}
                onConfirm={() => revokeOne.mutateAsync(s.id)}
              >
                <Button size="small" loading={revokeOne.isPending && revokeOne.variables === s.id}>
                  {t("revokeOne")}
                </Button>
              </Popconfirm>
            ) : null}
          </div>
        );
      })}
    </div>
  );

  if (embedded) {
    return (
      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <Typography.Text strong>{t("title")}</Typography.Text>
          {bulkButton}
        </div>
        <Typography.Paragraph type="secondary" className="!mb-1 text-xs">
          {t("adminHint")}
        </Typography.Paragraph>
        {body}
      </div>
    );
  }

  return (
    <Card title={t("title")} extra={bulkButton}>
      <Typography.Paragraph type="secondary" className="!mb-2 text-sm">
        {t("selfHint")}
      </Typography.Paragraph>
      {body}
    </Card>
  );
}
