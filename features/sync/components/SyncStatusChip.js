"use client";

import dayjs from "@/lib/dayjs";
import { CloudOutlined, DisconnectOutlined } from "@ant-design/icons";
import { Popover, Typography } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { useSyncStatus } from "../hooks/useSyncStatus";

/** A shop that has not reached the cloud for this long shows the chip even without an error. */
const LATE_AFTER_MINUTES = 30;

/**
 * Shop servers only: shows in the header when the shop cannot reach the cloud (or has not synced for a
 * while), with the last sync time and what still works offline. Hidden while everything is fine and in
 * the cloud.
 */
export default function SyncStatusChip() {
  const t = useTranslations("Sync");
  const locale = useLocale();
  const { data } = useSyncStatus();

  if (!data || data.role !== "branch") return null;

  const last = data.last_sync_at ? dayjs(data.last_sync_at) : null;
  const late = !last || dayjs().diff(last, "minute") >= LATE_AFTER_MINUTES;
  if (!data.offline && !late) return null;

  const tone = "warning";
  const chip = data.offline ? t("chipOffline") : t("chipLate");
  const when = last ? last.locale(locale === "ar" ? "ar" : "en").fromNow() : null;

  const details = (
    <div className="flex w-80 flex-col gap-2">
      <Typography.Text strong>{data.offline ? t("offlineTitle") : t("lateTitle")}</Typography.Text>
      <Typography.Text type="secondary" className="text-xs">
        {data.offline ? t("offlineText") : t("lateText")}
      </Typography.Text>
      <Typography.Text className="text-xs">{when ? t("lastSync", { time: when }) : t("neverSynced")}</Typography.Text>
      {data.last_error && !data.offline ? (
        <Typography.Text type="secondary" className="break-words text-xs">
          {t("lastError", { error: data.last_error })}
        </Typography.Text>
      ) : null}
    </div>
  );

  const Icon = data.offline ? DisconnectOutlined : CloudOutlined;

  return (
    <Popover content={details} trigger="click" placement="bottomRight">
      <button
        type="button"
        className={`shell-context-chip shell-licence-chip is-${tone}`}
        aria-label={t("chipAria", { state: chip })}
        title={when ? t("lastSync", { time: when }) : t("neverSynced")}
      >
        <Icon className="shell-context-chip-icon" aria-hidden />
        <span className="shell-context-chip-text">
          <span className="shell-context-chip-org">{t("chipLabel")}</span>
          <span className="shell-context-chip-sep" aria-hidden>
            ·
          </span>
          <span className="shell-context-chip-branch">{chip}</span>
        </span>
      </button>
    </Popover>
  );
}
