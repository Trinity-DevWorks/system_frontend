"use client";

import { LICENCE_CHANGED_EVENT } from "@/lib/licence-events";
import { usePermissions } from "@/lib/permissions";
import { formatTenantDate } from "@/lib/tenant-format";
import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { SafetyCertificateOutlined, UploadOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Popover, Typography, Upload } from "antd";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { LICENCE_STATUS_QUERY_KEY, fetchLicenceStatus, installLicence } from "../api/licence.api";

/** Days before the end date when the chip turns to a warning (same as the server's default). */
const WARN_DAYS = 14;

/**
 * Local install (shop server) only: licence state as a chip in the header, next to the branch chip.
 * - Hidden while the licence has more than 14 days left. Shows the days left (warning colour) in the
 *   last 14 days and in grace; red when read-only (ended, PC date wrong) or locked (no / invalid licence).
 * - Click → details; users with company settings → edit can install a new licence file there.
 * In the cloud the server answers `not_required` and nothing shows.
 */
export default function LicenceHeaderChip() {
  const t = useTranslations("Licence");
  const tApiErrors = useTranslations("ApiErrors");
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { can } = usePermissions();

  const { data, refetch } = useQuery({
    queryKey: LICENCE_STATUS_QUERY_KEY,
    queryFn: fetchLicenceStatus,
    staleTime: 60_000,
    refetchInterval: 10 * 60_000,
    refetchOnWindowFocus: true,
  });

  // A request refused for licence reasons → read the state again at once.
  useEffect(() => {
    const onChange = () => refetch();
    window.addEventListener(LICENCE_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(LICENCE_CHANGED_EVENT, onChange);
  }, [refetch]);

  const upload = useMutation({
    mutationFn: installLicence,
    onSuccess: () => {
      message.success(t("installed"));
      // Everything that failed while locked can load now.
      queryClient.invalidateQueries();
    },
    onError: (error) => message.error(getLocalizedApiErrorMessage(tApiErrors, error) || t("installFailed")),
  });

  const state = data?.state;
  if (!state || state === "not_required") return null;

  const daysLeft = typeof data.days_left === "number" ? data.days_left : null;
  // Plenty of time left → nothing to say; the chip appears in the last WARN_DAYS days.
  if (state === "ok" && (daysLeft == null || daysLeft > WARN_DAYS)) return null;
  const graceLeft = typeof data.grace_left === "number" ? data.grace_left : null;
  const date = data.expires_on ? formatTenantDate(data.expires_on) : "";

  const timeLeft = (days) => (days <= 0 ? t("chipToday") : t("chipDays", { days }));

  /** tone: ok | warning | error; chip = short header text; title/text = popover. */
  const view = {
    ok: {
      tone: daysLeft != null && daysLeft <= WARN_DAYS ? "warning" : "ok",
      chip: daysLeft != null ? timeLeft(daysLeft) : t("chipActive"),
      title: daysLeft != null && daysLeft <= WARN_DAYS ? t("endsSoon", { date, days: daysLeft }) : t("activeUntil", { date }),
    },
    grace: { tone: "warning", chip: t("chipGrace", { days: graceLeft ?? 0 }), title: t("grace", { date }), text: t("graceText", { days: graceLeft ?? 0 }) },
    expired: { tone: "error", chip: t("chipReadOnly"), title: t("expired", { date }), text: t("readOnlyText") },
    clock_behind: { tone: "error", chip: t("chipClock"), title: t("clockBehind"), text: t("clockBehindText") },
    missing: { tone: "error", chip: t("chipMissing"), title: t("missing"), text: t("lockedText") },
    invalid: { tone: "error", chip: t("chipInvalid"), title: t("invalid"), text: t("lockedText") },
  }[state] ?? { tone: "error", chip: t("chipInvalid"), title: t("invalid"), text: t("lockedText") };

  const canInstall = can("company_settings", "edit") && state !== "clock_behind";

  const details = (
    <div className="flex w-72 flex-col gap-2">
      <Typography.Text strong>{view.title}</Typography.Text>
      {view.text ? <Typography.Text type="secondary" className="text-xs">{view.text}</Typography.Text> : null}
      {data.company || date ? (
        <div className="flex flex-col gap-0.5 text-xs">
          {data.company ? (
            <span>
              <Typography.Text type="secondary">{t("company")}: </Typography.Text>
              {data.company}
            </span>
          ) : null}
          {date ? (
            <span>
              <Typography.Text type="secondary">{t("endsOn")}: </Typography.Text>
              {date}
            </span>
          ) : null}
        </div>
      ) : null}
      {canInstall ? (
        <Upload
          accept=".lic,.txt"
          showUploadList={false}
          maxCount={1}
          beforeUpload={async (file) => {
            upload.mutate((await file.text()).trim());
            return false; // read in the browser; nothing is uploaded as a file
          }}
        >
          <Button size="small" type={view.tone === "ok" ? "default" : "primary"} icon={<UploadOutlined />} loading={upload.isPending}>
            {t("install")}
          </Button>
        </Upload>
      ) : null}
    </div>
  );

  return (
    <Popover content={details} trigger="click" placement="bottomRight">
      <button
        type="button"
        className={`shell-context-chip shell-licence-chip is-${view.tone}`}
        aria-label={t("chipAria", { state: view.chip })}
        title={view.title}
      >
        <SafetyCertificateOutlined className="shell-context-chip-icon" aria-hidden />
        <span className="shell-context-chip-text">
          <span className="shell-context-chip-org">{t("chipLabel")}</span>
          <span className="shell-context-chip-sep" aria-hidden>
            ·
          </span>
          <span className="shell-context-chip-branch">{view.chip}</span>
        </span>
      </button>
    </Popover>
  );
}
