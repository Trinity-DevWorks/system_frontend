"use client";

import { formatDateTime } from "@/lib/record-lock/formatLockTime";
import { useRecordLockContext } from "@/lib/record-lock/RecordLockContext";
import { CloudServerOutlined, LockOutlined } from "@ant-design/icons";
import { Alert, Button, Space } from "antd";
import { useTranslations } from "next-intl";

/**
 * Top of an edit drawer: "Being edited by Sara since 10:42 — view only", or "changed by
 * someone else while you were away — reload", or (cloud) "this branch's shop server is offline —
 * view only". Nothing while this screen holds the lock.
 */
export default function RecordLockBanner() {
  const t = useTranslations("RecordLock");
  const lock = useRecordLockContext();
  if (!lock) return null;

  if (lock.status === "locked") {
    const sameUser = lock.holder?.same_user === "yes";
    return (
      <Alert
        className="mb-3"
        type="warning"
        showIcon
        icon={<LockOutlined />}
        title={
          sameUser
            ? t("lockedByYou")
            : t("lockedBy", {
                name: lock.holder?.name || t("someone"),
                since: formatDateTime(lock.holder?.since),
              })
        }
        description={
          sameUser
            ? t("lockedByYouHint")
            : lock.holder?.place
              ? `${t("lockedPlace", { place: lock.holder.place })} ${t("lockedHint")}`
              : t("lockedHint")
        }
        action={
          <Space orientation="vertical" size={4}>
            {sameUser ? (
              <Button size="small" type="primary" onClick={lock.takeOver}>
                {t("takeOver")}
              </Button>
            ) : null}
            <Button size="small" onClick={lock.retry}>
              {t("tryAgain")}
            </Button>
          </Space>
        }
      />
    );
  }

  if (lock.status === "offline") {
    return (
      <Alert
        className="mb-3"
        type="info"
        showIcon
        icon={<CloudServerOutlined />}
        title={t("shopOfflineTitle")}
        description={t("shopOfflineHint")}
        action={
          <Button size="small" onClick={lock.retry}>
            {t("tryAgain")}
          </Button>
        }
      />
    );
  }

  if (lock.status === "changed") {
    return (
      <Alert
        className="mb-3"
        type="warning"
        showIcon
        title={t("changedTitle")}
        description={t("changedHint")}
        action={
          <Button size="small" type="primary" onClick={lock.reload}>
            {t("reload")}
          </Button>
        }
      />
    );
  }

  return null;
}
