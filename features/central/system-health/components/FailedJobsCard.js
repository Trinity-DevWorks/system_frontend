"use client";

import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { formatTenantDateTime } from "@/lib/tenant-format";
import { DeleteOutlined, RedoOutlined } from "@ant-design/icons";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Card, Popconfirm, Space, Table, Tag, Tooltip, Typography } from "antd";
import { useState } from "react";
import {
  deleteAllFailedJobs,
  deleteFailedJob,
  fetchFailedJobs,
  retryAllFailedJobs,
  retryFailedJob,
} from "../api/systemHealth.api";
import { CENTRAL_SYSTEM_HEALTH_QUERY_KEY, centralFailedJobsQueryKey } from "../queries/systemHealthQueryKeys";

const PAGE_SIZE = 10;

/**
 * Background jobs that crashed: which job, which tenant, when and why, with Retry / Delete.
 *
 * @param {{
 *   canEdit: boolean;
 *   t: (key: string, values?: Record<string, unknown>) => string;
 *   tApiErrors: (key: string) => string;
 * }} props
 */
export default function FailedJobsCard({ canEdit, t, tApiErrors }) {
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: centralFailedJobsQueryKey(page),
    queryFn: () => fetchFailedJobs({ page, per_page: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const rows = Array.isArray(query.data?.rows) ? query.data.rows : [];
  const total = Number(query.data?.total ?? 0);

  // The job list and the summary card both change after an action.
  const refreshAll = () => queryClient.invalidateQueries({ queryKey: CENTRAL_SYSTEM_HEALTH_QUERY_KEY });
  const onError = (err) => message.error(getLocalizedApiErrorMessage(tApiErrors, err) || t("actionError"));

  const retryOne = useMutation({
    mutationFn: retryFailedJob,
    onSuccess: () => message.success(t("retriedOne")),
    onError,
    onSettled: refreshAll,
  });
  const deleteOne = useMutation({
    mutationFn: deleteFailedJob,
    onSuccess: () => message.success(t("deletedOne")),
    onError,
    onSettled: refreshAll,
  });
  const retryAll = useMutation({
    mutationFn: retryAllFailedJobs,
    onSuccess: (data) => {
      setPage(1);
      message.success(t("retriedAll", { count: Number(data?.count ?? 0) }));
    },
    onError,
    onSettled: refreshAll,
  });
  const deleteAll = useMutation({
    mutationFn: deleteAllFailedJobs,
    onSuccess: (data) => {
      setPage(1);
      message.success(t("deletedAll", { count: Number(data?.count ?? 0) }));
    },
    onError,
    onSettled: refreshAll,
  });

  const showError = (row) =>
    modal.info({
      title: t("errorDetailsTitle", { job: row.job }),
      width: 760,
      content: (
        <pre className="max-h-[60vh] overflow-auto rounded bg-[var(--ant-color-fill-tertiary)] p-3 text-xs whitespace-pre-wrap">
          {row.exception}
        </pre>
      ),
      okText: t("close"),
    });

  const columns = [
    {
      title: t("colJob"),
      key: "job",
      render: (_v, r) => (
        <Tooltip title={r.job_class}>
          <Typography.Text strong>{r.job}</Typography.Text>
        </Tooltip>
      ),
    },
    {
      title: t("colTenant"),
      dataIndex: "tenant_id",
      key: "tenant_id",
      width: 140,
      render: (v) => (v ? <Tag className="!m-0">{v}</Tag> : <Typography.Text type="secondary">{t("central")}</Typography.Text>),
    },
    {
      title: t("colError"),
      dataIndex: "error",
      key: "error",
      render: (v, r) => (
        <button
          type="button"
          title={t("showDetails")}
          onClick={() => showError(r)}
          className="block max-w-[28rem] cursor-pointer truncate border-0 bg-transparent p-0 text-start text-xs text-[var(--ant-color-error)] hover:underline"
        >
          {v}
        </button>
      ),
    },
    {
      title: t("colFailedAt"),
      dataIndex: "failed_at",
      key: "failed_at",
      width: 170,
      render: (v) => <span className="whitespace-nowrap">{v ? formatTenantDateTime(v) : "—"}</span>,
    },
    ...(canEdit
      ? [
          {
            title: "",
            key: "actions",
            width: 96,
            align: /** @type {const} */ ("center"),
            render: (_v, r) => (
              <Space size={4}>
                <Tooltip title={t("retry")}>
                  <Button
                    size="small"
                    icon={<RedoOutlined />}
                    aria-label={t("retry")}
                    loading={retryOne.isPending && retryOne.variables === r.id}
                    onClick={() => retryOne.mutate(r.id)}
                  />
                </Tooltip>
                <Popconfirm
                  title={t("confirmDeleteOne")}
                  okText={t("delete")}
                  cancelText={t("cancel")}
                  okButtonProps={{ danger: true }}
                  onConfirm={() => deleteOne.mutateAsync(r.id)}
                >
                  <Button size="small" danger icon={<DeleteOutlined />} aria-label={t("delete")} />
                </Popconfirm>
              </Space>
            ),
          },
        ]
      : []),
  ];

  const bulk =
    canEdit && total > 0 ? (
      <Space wrap>
        <Popconfirm
          title={t("confirmRetryAll", { count: total })}
          okText={t("retryAll")}
          cancelText={t("cancel")}
          onConfirm={() => retryAll.mutateAsync()}
        >
          <Button size="small" icon={<RedoOutlined />} loading={retryAll.isPending}>
            {t("retryAll")}
          </Button>
        </Popconfirm>
        <Popconfirm
          title={t("confirmDeleteAll", { count: total })}
          okText={t("deleteAll")}
          cancelText={t("cancel")}
          okButtonProps={{ danger: true }}
          onConfirm={() => deleteAll.mutateAsync()}
        >
          <Button size="small" danger icon={<DeleteOutlined />} loading={deleteAll.isPending}>
            {t("deleteAll")}
          </Button>
        </Popconfirm>
      </Space>
    ) : null;

  return (
    <Card size="small" title={t("failedJobsTitle", { count: total })} extra={bulk}>
      <Typography.Paragraph type="secondary" className="!mb-2 text-xs">
        {t("failedJobsHint")}
      </Typography.Paragraph>
      <Table
        size="small"
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={query.isPending || query.isFetching}
        locale={{ emptyText: t("failedJobsEmpty") }}
        scroll={{ x: "max-content" }}
        pagination={
          total > PAGE_SIZE
            ? { current: page, pageSize: PAGE_SIZE, total, size: "small", showSizeChanger: false, onChange: setPage }
            : false
        }
      />
    </Card>
  );
}
