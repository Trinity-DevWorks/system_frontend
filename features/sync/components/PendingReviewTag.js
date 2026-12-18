"use client";

import { Tag, Tooltip } from "antd";
import { useTranslations } from "next-intl";

/**
 * Orange tag for a row added at a shop that head office has not reviewed yet
 * (`pending_review` from the API). Renders nothing for reviewed rows.
 *
 * @param {{ pending?: boolean }} props
 */
export function PendingReviewTag({ pending }) {
  const t = useTranslations("Sync");
  if (!pending) return null;
  return (
    <Tooltip title={t("pendingReviewHint")}>
      <Tag color="orange" className="!me-1">
        {t("pendingReviewTag")}
      </Tag>
    </Tooltip>
  );
}

/**
 * Table render for a name column: the review tag (when waiting) then the name.
 *
 * @param {unknown} value
 * @param {{ pending_review?: boolean } | undefined} record
 */
export function renderNameWithReview(value, record) {
  return (
    <span>
      <PendingReviewTag pending={record?.pending_review} />
      {value == null || value === "" ? "—" : String(value)}
    </span>
  );
}
