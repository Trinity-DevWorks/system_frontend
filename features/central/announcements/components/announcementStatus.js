import { Tag } from "antd";

const STATUS_COLOR = { draft: "default", scheduled: "gold", live: "green", ended: "default" };
const TYPE_COLOR = { info: "blue", success: "green", warning: "gold", critical: "red" };

/**
 * @param {string} status draft | scheduled | live | ended
 * @param {(key: string) => string} t CentralAnnouncements
 */
export function renderAnnouncementStatus(status, t) {
  return <Tag color={STATUS_COLOR[status] ?? "default"}>{t(`status_${STATUS_COLOR[status] ? status : "draft"}`)}</Tag>;
}

/**
 * @param {string} type info | success | warning | critical
 * @param {(key: string) => string} t CentralAnnouncements
 */
export function renderAnnouncementType(type, t) {
  return <Tag color={TYPE_COLOR[type] ?? "blue"}>{t(`type_${TYPE_COLOR[type] ? type : "info"}`)}</Tag>;
}
