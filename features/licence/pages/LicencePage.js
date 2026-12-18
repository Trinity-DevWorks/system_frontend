"use client";

import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { LICENCE_CHANGED_EVENT } from "@/lib/licence-events";
import { usePermissions } from "@/lib/permissions";
import { formatTenantDate } from "@/lib/tenant-format";
import { ReloadOutlined, UploadOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Card, Descriptions, Spin, Tag, Typography, Upload } from "antd";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { LICENCE_STATUS_QUERY_KEY, fetchLicenceStatus, installLicence } from "../api/licence.api";

/** Days before the end date when the state is shown as a warning (same as the server's default). */
const WARN_DAYS = 14;

/** state → Tag colour + label key. */
const STATE_TAG = {
  ok: ["green", "stateOk"],
  grace: ["orange", "stateGrace"],
  expired: ["red", "stateExpired"],
  clock_behind: ["red", "stateClockBehind"],
  missing: ["red", "stateMissing"],
  invalid: ["red", "stateInvalid"],
};

/**
 * Settings → Licence (shop servers only): the installed licence, its end date and time left, and a
 * button to install a new licence file at any time. The header chip only appears near the end.
 */
export default function LicencePage() {
  const t = useTranslations("Licence");
  const tApiErrors = useTranslations("ApiErrors");
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { can } = usePermissions();

  const { data, isPending, isError, error, isFetching, refetch } = useQuery({
    queryKey: LICENCE_STATUS_QUERY_KEY,
    queryFn: fetchLicenceStatus,
    staleTime: 60_000,
  });

  useEffect(() => {
    const onChange = () => refetch();
    window.addEventListener(LICENCE_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(LICENCE_CHANGED_EVENT, onChange);
  }, [refetch]);

  const upload = useMutation({
    mutationFn: installLicence,
    onSuccess: () => {
      message.success(t("installed"));
      queryClient.invalidateQueries();
    },
    onError: (err) => message.error(getLocalizedApiErrorMessage(tApiErrors, err) || t("installFailed")),
  });

  if (isPending) {
    return (
      <div className="flex min-h-40 items-center justify-center">
        <Spin />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert
        type="error"
        showIcon
        title={t("loadError")}
        description={getLocalizedApiErrorMessage(tApiErrors, error)}
        action={
          <Button size="small" onClick={() => refetch()}>
            {t("retry")}
          </Button>
        }
      />
    );
  }

  if (data.state === "not_required") {
    return <Alert type="info" showIcon title={t("notRequired")} />;
  }

  const state = data.state;
  const daysLeft = typeof data.days_left === "number" ? data.days_left : null;
  const graceLeft = typeof data.grace_left === "number" ? data.grace_left : null;
  const date = data.expires_on ? formatTenantDate(data.expires_on) : "";
  const endingSoon = state === "ok" && daysLeft != null && daysLeft <= WARN_DAYS;
  const [tagColor, tagKey] = endingSoon ? ["orange", "stateEndingSoon"] : (STATE_TAG[state] ?? ["red", "stateInvalid"]);
  const hasLicence = state !== "missing" && state !== "invalid";
  const branchIds = Array.isArray(data.branch_ids) ? data.branch_ids : null;
  const modules = Array.isArray(data.modules) ? data.modules : null;

  /** Problem text shown above the details (none while everything is fine). */
  const notice = {
    grace: { type: "warning", title: t("grace", { date }), text: t("graceText", { days: graceLeft ?? 0 }) },
    expired: { type: "error", title: t("expired", { date }), text: t("readOnlyText") },
    clock_behind: { type: "error", title: t("clockBehind"), text: t("clockBehindText") },
    missing: { type: "error", title: t("missing"), text: t("lockedText") },
    invalid: { type: "error", title: t("invalid"), text: t("lockedText") },
  }[state] ?? (endingSoon ? { type: "warning", title: t("endsSoon", { date, days: daysLeft }) } : null);

  const timeLeft =
    daysLeft == null ? "—" : daysLeft > 0 ? t("chipDays", { days: daysLeft }) : daysLeft === 0 ? t("chipToday") : t("endedDaysAgo", { days: -daysLeft });

  const canInstall = can("company_settings", "edit");

  return (
    <div className="mx-auto flex w-full max-w-2xl min-h-0 min-w-0 flex-col gap-4 pb-6 pt-2">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Typography.Text type="secondary" className="text-xs uppercase tracking-wide">
              {t("pageEyebrow")}
            </Typography.Text>
            <Typography.Title level={3} className="!mb-1 !mt-0">
              {data.company || t("pageTitle")}
            </Typography.Title>
            <Typography.Text type="secondary">{t("pageIntro")}</Typography.Text>
          </div>
          <div className="flex items-center gap-2">
            <Tag color={tagColor} variant="outlined" className="!m-0">
              {t(tagKey)}
            </Tag>
            <Button size="small" icon={<ReloadOutlined />} loading={isFetching} onClick={() => refetch()} aria-label={t("retry")} />
          </div>
        </div>

        {notice ? (
          <Alert
            className="!mt-4"
            type={/** @type {"warning" | "error"} */ (notice.type)}
            showIcon
            title={notice.title}
            description={notice.text}
          />
        ) : null}

        {data.installation_id ? (
          <div className="!mt-4 rounded-lg border border-dashed border-[var(--ant-color-border)] px-4 py-3">
            <Typography.Text type="secondary" className="text-xs">
              {t("installationId")}
            </Typography.Text>
            <div>
              <Typography.Text strong copyable={{ text: data.installation_id }} className="font-mono text-base">
                {data.installation_id}
              </Typography.Text>
            </div>
            <Typography.Text type="secondary" className="text-xs">
              {t("installationIdHint")}
            </Typography.Text>
          </div>
        ) : null}

        {hasLicence ? (
          <Descriptions className="!mt-4" column={1} size="small" bordered>
            <Descriptions.Item label={t("endsOn")}>
              {date || "—"}
              <Typography.Text type="secondary" className="ms-2 text-xs">
                ({timeLeft})
              </Typography.Text>
            </Descriptions.Item>
            <Descriptions.Item label={t("graceDays")}>
              {typeof data.grace_days === "number" ? t("graceDaysValue", { days: data.grace_days }) : "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("branches")}>
              {branchIds == null ? "—" : branchIds.length === 0 ? t("allBranches") : t("branchCount", { count: branchIds.length })}
            </Descriptions.Item>
            <Descriptions.Item label={t("modules")}>
              {modules == null ? (
                "—"
              ) : modules.length === 0 ? (
                t("allModules")
              ) : (
                <div className="flex flex-wrap gap-1">
                  {modules.map((code) => (
                    <Tag key={code} className="!m-0">
                      {code}
                    </Tag>
                  ))}
                </div>
              )}
            </Descriptions.Item>
            {data.limits ? (
              <Descriptions.Item label={t("limits")}>
                {t("limitsValue", {
                  users: data.limits.users ?? t("unlimited"),
                  branches: data.limits.branches ?? t("unlimited"),
                })}
              </Descriptions.Item>
            ) : null}
            <Descriptions.Item label={t("issuedOn")}>{data.issued_at ? formatTenantDate(data.issued_at) : "—"}</Descriptions.Item>
            <Descriptions.Item label={t("licenceId")}>
              <Typography.Text copyable={data.licence_id ? { text: data.licence_id } : false} className="font-mono text-xs">
                {data.licence_id || "—"}
              </Typography.Text>
            </Descriptions.Item>
          </Descriptions>
        ) : null}

        <div className="!mt-4 flex flex-wrap items-center gap-3">
          {canInstall && state !== "clock_behind" ? (
            <Upload
              accept=".lic,.txt"
              showUploadList={false}
              maxCount={1}
              beforeUpload={async (file) => {
                upload.mutate((await file.text()).trim());
                return false; // read in the browser; nothing is uploaded as a file
              }}
            >
              <Button type={hasLicence && !notice ? "default" : "primary"} icon={<UploadOutlined />} loading={upload.isPending}>
                {hasLicence ? t("installNew") : t("install")}
              </Button>
            </Upload>
          ) : null}
          <Typography.Text type="secondary" className="text-xs">
            {canInstall ? t("installHint") : t("installNoPermission")}
          </Typography.Text>
        </div>
      </Card>
    </div>
  );
}
