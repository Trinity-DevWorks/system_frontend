"use client";

import { Link } from "@/i18n/navigation";
import { formatTenantDateTime } from "@/lib/tenant-format";
import { GiftOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Empty, Popover, Tag, theme } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  ANNOUNCEMENT_ALERT_TYPE,
  TENANT_ANNOUNCEMENTS_QUERY_KEY,
  announcementText,
  fetchTenantAnnouncements,
  isExternalAnnouncementLink,
  markTenantAnnouncements,
} from "../api/announcements.api";

const PANEL_WIDTH = 380;
const LIST_MAX_HEIGHT = 420;

const TAG_COLOR = { info: "blue", success: "green", warning: "gold", critical: "red" };

/**
 * Header "What's new": every announcement of the last months (live or past), newest first.
 * Opening the list marks them as read, which clears the badge.
 */
export default function WhatsNewButton() {
  const t = useTranslations("Announcements");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { token } = theme.useToken();
  const [open, setOpen] = useState(false);

  // Same query (and cache) as the banners; the banners own the polling.
  const { data } = useQuery({
    queryKey: TENANT_ANNOUNCEMENTS_QUERY_KEY,
    queryFn: fetchTenantAnnouncements,
  });
  const items = data?.items ?? [];
  const unread = data?.unread ?? 0;

  const markRead = useMutation({
    mutationFn: (ids) => markTenantAnnouncements(ids, "read"),
    onSuccess: () =>
      queryClient.setQueryData(TENANT_ANNOUNCEMENTS_QUERY_KEY, (old) =>
        old ? { ...old, unread: 0, items: old.items.map((i) => ({ ...i, read: true, seen: true })) } : old,
      ),
  });

  const onOpenChange = (next) => {
    setOpen(next);
    const ids = items.filter((i) => !i.read).map((i) => i.id);
    if (next && ids.length) markRead.mutate(ids);
  };

  const content = (
    <div style={{ width: PANEL_WIDTH, maxWidth: "calc(100vw - 32px)" }}>
      <div className="px-4 pb-3 pt-3.5 text-[15px] font-semibold leading-5">{t("whatsNew")}</div>
      <div className="overflow-y-auto" style={{ maxHeight: LIST_MAX_HEIGHT, borderTop: `1px solid ${token.colorBorderSecondary}` }}>
        {items.length === 0 ? (
          <div className="px-4 py-10">
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("empty")} />
          </div>
        ) : (
          <ul className="m-0 list-none p-0">
            {items.map((item) => {
              const title = announcementText(item, "title", locale);
              const body = announcementText(item, "body", locale);
              const url = String(item.link_url ?? "").trim();
              const label = announcementText(item, "link_label", locale) || t("readMore");
              return (
                <li
                  key={item.id}
                  className="px-4 py-3"
                  style={{
                    borderBottom: `1px solid ${token.colorBorderSecondary}`,
                    background: item.read ? undefined : token.colorPrimaryBg,
                  }}
                >
                  <div className="mb-1 flex items-center gap-2">
                    <Tag color={TAG_COLOR[item.type] ?? "blue"} className="!m-0">
                      {t(`type_${ANNOUNCEMENT_ALERT_TYPE[item.type] ? item.type : "info"}`)}
                    </Tag>
                    <span className="text-xs" style={{ color: token.colorTextTertiary }}>
                      {item.starts_at ? formatTenantDateTime(item.starts_at) : ""}
                    </span>
                  </div>
                  {title ? <div className="text-sm font-medium">{title}</div> : null}
                  {body ? (
                    <div className="whitespace-pre-line text-xs" style={{ color: token.colorTextSecondary }}>
                      {body}
                    </div>
                  ) : null}
                  {url ? (
                    <div className="mt-1 text-xs">
                      {isExternalAnnouncementLink(url) ? (
                        <a href={url} target="_blank" rel="noopener noreferrer">
                          {label}
                        </a>
                      ) : (
                        <Link href={url} onClick={() => setOpen(false)}>
                          {label}
                        </Link>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottomRight"
      arrow={false}
      open={open}
      onOpenChange={onOpenChange}
      styles={{
        container: {
          padding: 4,
          borderRadius: 12,
          border: `1px solid ${token.colorBorderSecondary}`,
          boxShadow: token.boxShadowSecondary,
          background: token.colorBgElevated,
        },
      }}
    >
      <Badge
        count={unread}
        size="small"
        overflowCount={99}
        offset={[-2, 2]}
        color={token.colorPrimary}
        className="shell-notification-badge"
      >
        <button type="button" className="shell-header-icon-btn" aria-label={t("whatsNew")} title={t("whatsNew")}>
          <GiftOutlined />
        </button>
      </Badge>
    </Popover>
  );
}
