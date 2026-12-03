import { formatTenantMoney } from "@/lib/tenant-format";
import { EditOutlined } from "@ant-design/icons";
import { Button, Tag, Tooltip, Typography } from "antd";

const normalizeText = (value) => (typeof value === "string" ? value.trim() : "");

/**
 * @param {(key: string, values?: Record<string, unknown>) => string} t `useTranslations("CentralModules")`
 * @param {{ onEditPrice?: (record: Record<string, any>) => void }} [actions]
 * @returns {import("antd").TableProps["columns"]}
 */
export function getModuleTableColumns(t, actions = {}) {
  return [
    {
      title: t("colCode"),
      dataIndex: "code",
      key: "code",
      width: 150,
      sorter: (a, b) => normalizeText(a?.code).localeCompare(normalizeText(b?.code)),
      render: (value) => (
        <Typography.Text code className="text-xs">
          {value}
        </Typography.Text>
      ),
    },
    {
      title: t("colName"),
      dataIndex: "name",
      key: "name",
      width: 200,
      ellipsis: true,
      sorter: (a, b) =>
        normalizeText(a?.name).localeCompare(normalizeText(b?.name), undefined, { sensitivity: "base" }),
    },
    {
      title: t("colDescription"),
      dataIndex: "description",
      key: "description",
      width: 320,
      ellipsis: true,
      render: (value) => normalizeText(value) || "\u2014",
    },
    {
      title: t("colType"),
      dataIndex: "is_core",
      key: "is_core",
      width: 110,
      render: (value) =>
        value ? (
          <Tag color="blue" variant="filled">
            {t("typeCore")}
          </Tag>
        ) : (
          <Tag variant="filled">{t("typeOptional")}</Tag>
        ),
    },
    {
      title: t("colPages"),
      key: "pages",
      width: 90,
      align: "center",
      render: (_v, r) => (Array.isArray(r.pages) ? r.pages.length : "\u2014"),
    },
    {
      title: t("colMonthlyPrice"),
      dataIndex: "monthly_price",
      key: "monthly_price",
      width: 140,
      align: "end",
      sorter: (a, b) => Number(a.monthly_price ?? 0) - Number(b.monthly_price ?? 0),
      render: (v, r) => `${formatTenantMoney(Number(v ?? 0))} ${r.currency ?? ""}`,
    },
    {
      title: t("colYearlyPrice"),
      dataIndex: "yearly_price",
      key: "yearly_price",
      width: 140,
      align: "end",
      sorter: (a, b) => Number(a.yearly_price ?? 0) - Number(b.yearly_price ?? 0),
      render: (v, r) => `${formatTenantMoney(Number(v ?? 0))} ${r.currency ?? ""}`,
    },
    {
      title: t("colTenants"),
      dataIndex: "tenants_count",
      key: "tenants_count",
      width: 110,
      align: "center",
      sorter: (a, b) => Number(a.tenants_count ?? 0) - Number(b.tenants_count ?? 0),
      render: (value) => (value == null ? "\u2014" : value),
    },
    {
      title: t("colSortOrder"),
      dataIndex: "sort_order",
      key: "sort_order",
      width: 100,
      align: "center",
      defaultSortOrder: "ascend",
      sorter: (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0),
    },
    ...(actions.onEditPrice
      ? [
          {
            title: t("colActions"),
            key: "actions",
            fixed: "end",
            width: 72,
            align: "center",
            render: (_v, r) => (
              <Tooltip title={t("editPrice")}>
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  aria-label={t("editPrice")}
                  onClick={() => actions.onEditPrice?.(r)}
                />
              </Tooltip>
            ),
          },
        ]
      : []),
  ];
}
