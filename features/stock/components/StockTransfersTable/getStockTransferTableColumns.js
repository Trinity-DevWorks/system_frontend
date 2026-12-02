import { DeleteOutlined, EditOutlined, EyeOutlined, FilePdfOutlined, InboxOutlined, MoreOutlined, PrinterOutlined, SendOutlined, StopOutlined, UndoOutlined } from "@ant-design/icons";
import {
  getStockTransferStatusLabel,
  getStockTransferStatusTagColor,
  isStockTransferDispatchable,
  isStockTransferDraft,
} from "../../utils/stockTransferStatuses";
import { formatTenantDateTime } from "@/lib/tenant-format";
import { isDocumentPdfPrintable } from "@/shared/utils/documentPdf";
import dayjs from "dayjs";
import { Button, Dropdown, Tag, Typography } from "antd";

const toTime = (value) => (value ? dayjs(value).valueOf() : 0);

/**
 * @param {(key: string) => string} t
 * @param {{
 *   onView?: (record: unknown) => void;
 *   onEdit?: (record: unknown) => void;
 *   onDelete?: (record: unknown) => void;
 *   onDispatch?: (record: unknown) => void;
 *   onReceive?: (record: unknown) => void;
 *   onCloseOpen?: (record: unknown) => void;
 *   onCancel?: (record: unknown) => void;
 *   onPrint?: (record: unknown) => void;
 *   onDownloadPdf?: (record: unknown) => void;
 * }} [actions]
 */
export function getStockTransferTableColumns(t, actions = {}) {
  const { onView, onEdit, onDelete, onDispatch, onReceive, onCloseOpen, onCancel, onPrint, onDownloadPdf } = actions;

  return [
    {
      title: t("colTransferNumber"),
      dataIndex: "transfer_number",
      key: "transfer_number",
      width: 140,
      ellipsis: true,
      sorter: (a, b) => String(a.transfer_number ?? "").localeCompare(String(b.transfer_number ?? "")),
      render: (value) =>
        value ? (
          <Typography.Text code className="text-xs">
            {value}
          </Typography.Text>
        ) : (
          "\u2014"
        ),
    },
    {
      title: t("colFromWarehouse"),
      dataIndex: "from_warehouse_name",
      key: "from_warehouse_name",
      width: 180,
      ellipsis: true,
    },
    {
      title: t("colToWarehouse"),
      dataIndex: "to_warehouse_name",
      key: "to_warehouse_name",
      width: 180,
      ellipsis: true,
    },
    {
      title: t("colStatus"),
      dataIndex: "status",
      key: "status",
      width: 120,
      sorter: (a, b) => String(a.status ?? "").localeCompare(String(b.status ?? "")),
      render: (value) => {
        const label = getStockTransferStatusLabel(t, value);
        return <Tag color={getStockTransferStatusTagColor(value)}>{label}</Tag>;
      },
    },
    {
      title: t("colLinesCount"),
      dataIndex: "lines_count",
      key: "lines_count",
      width: 88,
      align: "right",
      sorter: (a, b) => Number(a.lines_count ?? 0) - Number(b.lines_count ?? 0),
    },
    {
      title: t("colDispatchedAt"),
      dataIndex: "dispatched_at",
      key: "dispatched_at",
      width: 180,
      sorter: (a, b) => toTime(a.dispatched_at) - toTime(b.dispatched_at),
      render: (value) => formatTenantDateTime(value) || "\u2014",
    },
    {
      title: t("colReceivedAt"),
      dataIndex: "received_at",
      key: "received_at",
      width: 180,
      sorter: (a, b) => toTime(a.received_at) - toTime(b.received_at),
      render: (value) => formatTenantDateTime(value) || "\u2014",
    },
    {
      title: t("colCreatedAt"),
      dataIndex: "created_at",
      key: "created_at",
      width: 180,
      sorter: (a, b) => toTime(a.created_at) - toTime(b.created_at),
      defaultSortOrder: "descend",
      render: (value) => formatTenantDateTime(value) || "\u2014",
    },
    {
      title: t("colActions"),
      key: "actions",
      width: 72,
      fixed: "right",
      render: (_, record) => {
        const isDraft = isStockTransferDraft(record?.status);
        const canDispatch = isStockTransferDispatchable(record?.status);
        const canReceive = record?.can_receive === true;
        const canCloseOpen = record?.can_close_open === true;
        const canCancel = record?.can_cancel_transit === true;
        const items = [
          {
            key: "view",
            icon: <EyeOutlined />,
            label: t("actionView"),
            disabled: !onView,
            onClick: () => onView?.(record),
          },
          ...(onPrint && isDocumentPdfPrintable("stock_transfer", record?.status)
            ? [
                {
                  key: "print",
                  icon: <PrinterOutlined />,
                  label: t("actionPrint"),
                  onClick: () => onPrint(record),
                },
              ]
            : []),
          ...(onDownloadPdf && isDocumentPdfPrintable("stock_transfer", record?.status)
            ? [
                {
                  key: "pdf",
                  icon: <FilePdfOutlined />,
                  label: t("actionDownloadPdf"),
                  onClick: () => onDownloadPdf(record),
                },
              ]
            : []),
          ...(canReceive
            ? [
                {
                  key: "receive",
                  icon: <InboxOutlined />,
                  label: t("actionReceiveTransfer"),
                  disabled: !onReceive,
                  onClick: () => onReceive?.(record),
                },
              ]
            : []),
          ...(isDraft
            ? [
                {
                  key: "edit",
                  icon: <EditOutlined />,
                  label: t("actionEdit"),
                  disabled: !onEdit,
                  onClick: () => onEdit?.(record),
                },
                ...(canDispatch
                  ? [
                      {
                        key: "dispatch",
                        icon: <SendOutlined />,
                        label: t("actionDispatchTransfer"),
                        disabled: !onDispatch,
                        onClick: () => onDispatch?.(record),
                      },
                    ]
                  : []),
                {
                  key: "delete",
                  icon: <DeleteOutlined />,
                  danger: true,
                  label: t("actionDelete"),
                  disabled: !onDelete,
                  onClick: () => onDelete?.(record),
                },
              ]
            : []),
          ...(canCloseOpen
            ? [
                {
                  key: "closeOpen",
                  icon: <UndoOutlined />,
                  label: t("actionCloseTransferOpen"),
                  disabled: !onCloseOpen,
                  onClick: () => onCloseOpen?.(record),
                },
              ]
            : []),
          ...(canCancel
            ? [
                {
                  key: "cancel",
                  icon: <StopOutlined />,
                  label: t("actionCancelTransfer"),
                  disabled: !onCancel,
                  onClick: () => onCancel?.(record),
                },
              ]
            : []),
        ];

        return (
          <Dropdown menu={{ items }} trigger={["click"]}>
            <Button type="text" icon={<MoreOutlined />} aria-label={t("actionMenu")} />
          </Dropdown>
        );
      },
    },
  ];
}
