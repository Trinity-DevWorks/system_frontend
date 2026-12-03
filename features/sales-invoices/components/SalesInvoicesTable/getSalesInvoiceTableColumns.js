import { CheckOutlined, DeleteOutlined, DollarOutlined, EditOutlined, EyeOutlined, FilePdfOutlined, MailOutlined, MoreOutlined, PrinterOutlined, RollbackOutlined } from "@ant-design/icons";
import { isSalesInvoiceDraft, salesInvoiceHasCreditableBalance, salesInvoiceStatusTag } from "../../utils/salesInvoiceStatuses";
import { formatTenantDate, formatTenantDateTime, formatTenantMoneyWithSymbol } from "@/lib/tenant-format";
import { isDocumentPdfPrintable } from "@/shared/utils/documentPdf";
import dayjs from "dayjs";
import { Button, Dropdown, Tag, Typography } from "antd";

const toTime = (value) => (value ? dayjs(value).valueOf() : 0);

/**
 * @param {(key: string) => string} t
 * @param {{
 *   onView?: (record: unknown) => void;
 *   onEdit?: (record: unknown) => void;
 *   onPost?: (record: unknown) => void;
 *   onDelete?: (record: unknown) => void;
 *   onReverse?: (record: unknown) => void;
 *   onCreateReceipt?: (record: unknown) => void;
 *   onCreateCreditNote?: (record: unknown) => void;
 *   onPrint?: (record: unknown) => void;
 *   onDownloadPdf?: (record: unknown) => void;
 *   onEmail?: (record: unknown) => void;
 *   emailLabel?: string;
 * }} [actions]
 */
export function getSalesInvoiceTableColumns(t, actions = {}) {
  const { onView, onEdit, onPost, onDelete, onReverse, onCreateReceipt, onCreateCreditNote, onPrint, onDownloadPdf, onEmail, emailLabel } = actions;

  return [
    {
      title: t("colNumber"),
      dataIndex: "invoice_number",
      key: "invoice_number",
      width: 140,
      ellipsis: true,
      sorter: (a, b) => String(a.invoice_number ?? "").localeCompare(String(b.invoice_number ?? "")),
      render: (value, record) =>
        value ? (
          <span className="inline-flex items-center gap-1">
            <Typography.Text code className="text-xs">
              {value}
            </Typography.Text>
            {record?.is_opening ? (
              <Tag color="geekblue" className="m-0" title={record?.original_number ?? undefined}>
                {t("openingTag")}
              </Tag>
            ) : null}
          </span>
        ) : (
          "\u2014"
        ),
    },
    {
      title: t("colDate"),
      dataIndex: "invoice_date",
      key: "invoice_date",
      width: 120,
      sorter: (a, b) => toTime(a.invoice_date) - toTime(b.invoice_date),
      render: (value) => formatTenantDate(value) || "\u2014",
    },
    {
      title: t("colCustomer"),
      dataIndex: "customer_name",
      key: "customer_name",
      width: 200,
      ellipsis: true,
    },
    {
      title: t("colStatus"),
      dataIndex: "status",
      key: "status",
      width: 140,
      sorter: (a, b) => String(a.status ?? "").localeCompare(String(b.status ?? "")),
      render: (value, record) => {
        const tag = salesInvoiceStatusTag(t, value, record?.paid_total, record?.net_to_pay);
        return <Tag color={tag.color}>{tag.label}</Tag>;
      },
    },
    {
      title: t("colGrandTotal"),
      dataIndex: "grand_total",
      key: "grand_total",
      width: 160,
      align: "right",
      sorter: (a, b) => Number(a.grand_total ?? 0) - Number(b.grand_total ?? 0),
      render: (value, record) => formatTenantMoneyWithSymbol(value, record?.currency?.symbol) || "\u2014",
    },
    {
      title: t("colPaidTotal"),
      dataIndex: "paid_total",
      key: "paid_total",
      width: 150,
      align: "right",
      sorter: (a, b) => Number(a.paid_total ?? 0) - Number(b.paid_total ?? 0),
      render: (value, record) => formatTenantMoneyWithSymbol(value, record?.currency?.symbol) || "\u2014",
    },
    {
      title: t("colCreditedTotal"),
      dataIndex: "credited_total",
      key: "credited_total",
      width: 150,
      align: "right",
      sorter: (a, b) => Number(a.credited_total ?? 0) - Number(b.credited_total ?? 0),
      render: (value, record) => formatTenantMoneyWithSymbol(value, record?.currency?.symbol) || "\u2014",
    },
    {
      title: t("colNetToPay"),
      dataIndex: "net_to_pay",
      key: "net_to_pay",
      width: 160,
      align: "right",
      sorter: (a, b) => Number(a.net_to_pay ?? 0) - Number(b.net_to_pay ?? 0),
      render: (value, record) => formatTenantMoneyWithSymbol(value, record?.currency?.symbol) || "\u2014",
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
        const isDraft = isSalesInvoiceDraft(record?.status);
        // Opening invoices are managed from the customer/supplier: no print, return or reverse here.
        const opening = record?.is_opening === true;
        const items = [
          {
            key: "view",
            icon: <EyeOutlined />,
            label: t("actionView"),
            disabled: !onView,
            onClick: () => onView?.(record),
          },
          ...(onPrint && !opening && isDocumentPdfPrintable("sales_invoice", record?.status)
            ? [
                {
                  key: "print",
                  icon: <PrinterOutlined />,
                  label: t("actionPrint"),
                  onClick: () => onPrint(record),
                },
              ]
            : []),
          ...(onDownloadPdf && !opening && isDocumentPdfPrintable("sales_invoice", record?.status)
            ? [
                {
                  key: "pdf",
                  icon: <FilePdfOutlined />,
                  label: t("actionDownloadPdf"),
                  onClick: () => onDownloadPdf(record),
                },
              ]
            : []),
          ...(onEmail && !opening && isDocumentPdfPrintable("sales_invoice", record?.status)
            ? [
                {
                  key: "email",
                  icon: <MailOutlined />,
                  label: emailLabel,
                  onClick: () => onEmail(record),
                },
              ]
            : []),
          ...(onCreateCreditNote && !opening && salesInvoiceHasCreditableBalance(record)
            ? [
                {
                  key: "create-credit-note",
                  icon: <RollbackOutlined />,
                  label: t("actionCreateCreditNote"),
                  onClick: () => onCreateCreditNote(record),
                },
              ]
            : []),
          ...(onCreateReceipt && record?.status === "posted" && Number(record?.net_to_pay) > 0
            ? [
                {
                  key: "create-receipt",
                  icon: <DollarOutlined />,
                  label: t("actionCreateReceipt"),
                  onClick: () => onCreateReceipt(record),
                },
              ]
            : []),
          ...(isDraft && onPost
            ? [
                {
                  key: "post",
                  icon: <CheckOutlined />,
                  label: t("actionPost"),
                  onClick: () => onPost(record),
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
          ...(onReverse && !opening && record?.status === "posted"
            ? [
                {
                  key: "reverse",
                  icon: <RollbackOutlined />,
                  danger: true,
                  label: t("actionReverse"),
                  onClick: () => onReverse(record),
                },
              ]
            : []),
        ];

        return (
          <Dropdown menu={{ items }} trigger={["click"]}>
            <Button
              type="text"
              icon={<MoreOutlined />}
              aria-label={t("actionMenu")}
              onClick={(event) => event.stopPropagation()}
            />
          </Dropdown>
        );
      },
    },
  ];
}
