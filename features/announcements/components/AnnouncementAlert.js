"use client";

import { Link } from "@/i18n/navigation";
import { CloseOutlined } from "@ant-design/icons";
import { Alert } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { ANNOUNCEMENT_ALERT_TYPE, announcementText, isExternalAnnouncementLink } from "../api/announcements.api";

/**
 * One announcement as a banner. Also used by the central preview.
 *
 * @param {{
 *   item: Record<string, any>;
 *   locale?: string;
 *   onClose?: () => void;
 *   className?: string;
 * }} props
 */
export default function AnnouncementAlert({ item, locale: localeProp, onClose, className = "" }) {
  const t = useTranslations("Announcements");
  const appLocale = useLocale();
  const locale = localeProp ?? appLocale;

  const title = announcementText(item, "title", locale);
  const body = announcementText(item, "body", locale);
  const url = String(item?.link_url ?? "").trim();
  const label = announcementText(item, "link_label", locale) || t("readMore");

  const link = url ? (
    isExternalAnnouncementLink(url) ? (
      <a href={url} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap font-medium">
        {label}
      </a>
    ) : (
      <Link href={url} className="whitespace-nowrap font-medium">
        {label}
      </Link>
    )
  ) : null;

  return (
    <Alert
      type={ANNOUNCEMENT_ALERT_TYPE[item?.type] ?? "info"}
      showIcon
      banner
      className={`rounded-md ${className}`}
      title={title || body}
      description={
        title && (body || link) ? (
          <div dir={locale === "ar" ? "rtl" : "ltr"} className="whitespace-pre-line">
            {body}
            {body && link ? " " : null}
            {link}
          </div>
        ) : !title && link ? (
          link
        ) : undefined
      }
      // antd 6 shows the × for an object `closable` only when it has a `closeIcon`.
      closable={onClose ? { closeIcon: <CloseOutlined />, onClose, "aria-label": t("close") } : false}
    />
  );
}
