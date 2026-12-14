"use client";

import { Checkbox, Table, Typography } from "antd";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PERM_FLAGS,
  allRowsCheckState,
  applyAllFlagsToRow,
  applyFlagToRow,
  columnCheckState,
  rowAllCheckState,
  rowAllowsFlag,
} from "../utils/permissionsMatrixUtils";
import { toId } from "@/shared/utils/id";

/**
 * @param {{
 *   rows: Array<Record<string, unknown>>;
 *   readOnly: boolean;
 *   search: string;
 *   onChange: (next: Array<Record<string, unknown>>) => void;
 *   t: (key: string, values?: Record<string, unknown>) => string;
 *   flags?: readonly import("../utils/permissionsMatrixUtils").PermFlag[];
 * }} props `flags` defaults to every tenant flag; central passes the subset its catalog stores.
 */
export default function PermissionMatrixTable({ rows, readOnly, search, onChange, t, flags = PERM_FLAGS }) {
  // The body height must fit the box the page gives the table (alerts above it change that), so measure it.
  const boxRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const [bodyHeight, setBodyHeight] = useState(/** @type {number | null} */ (null));
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const measure = () => {
      const header = box.querySelector(".ant-table-header");
      const headerHeight = header instanceof HTMLElement ? header.offsetHeight : 0;
      setBodyHeight(Math.max(120, box.clientHeight - headerHeight));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const resourceName = useCallback(
    (row) =>
      t.has?.(`resources.${row.resource_key}`)
        ? t(`resources.${row.resource_key}`)
        : String(row.resource_label ?? row.resource_key ?? ""),
    [t],
  );
  const filteredRows = useMemo(() => {
    const q = String(search ?? "").trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      return [resourceName(row), row.resource_label, row.resource_key].some((v) => String(v ?? "").toLowerCase().includes(q));
    });
  }, [resourceName, rows, search]);

  const filteredIdSet = useMemo(
    () => new Set(filteredRows.map((r) => toId(r.permission_id))),
    [filteredRows],
  );

  const setFlag = (permissionId, flag, checked) => {
    if (readOnly) return;
    onChange(
      rows.map((row) =>
        toId(row.permission_id) === toId(permissionId)
          ? applyFlagToRow(row, flag, checked)
          : row,
      ),
    );
  };

  const setFlagForFiltered = (flag, checked) => {
    if (readOnly) return;
    const next = rows.map((row) =>
      filteredIdSet.has(toId(row.permission_id))
        ? applyFlagToRow(row, flag, checked)
        : row,
    );
    onChange(next);
  };

  const setAllForRow = (permissionId, checked) => {
    if (readOnly) return;
    onChange(
      rows.map((row) =>
        toId(row.permission_id) === toId(permissionId)
          ? applyAllFlagsToRow(row, checked)
          : row,
      ),
    );
  };

  const setAllForFiltered = (checked) => {
    if (readOnly) return;
    onChange(
      rows.map((row) =>
        filteredIdSet.has(toId(row.permission_id))
          ? applyAllFlagsToRow(row, checked)
          : row,
      ),
    );
  };

  const allHeaderState = allRowsCheckState(filteredRows);

  /** @type {import("antd").TableProps<Record<string, unknown>>["columns"]} */
  const columns = [
    {
      title: t("colResource"),
      dataIndex: "resource_label",
      key: "resource",
      fixed: "start",
      width: 260,
      render: (_, record) => (
        <div className="truncate py-0.5 font-medium text-[var(--ant-color-text)]">{resourceName(record)}</div>
      ),
    },
    {
      title: (
        <div className="flex flex-col items-center gap-1">
          <Checkbox
            checked={allHeaderState.checked}
            indeterminate={allHeaderState.indeterminate}
            disabled={readOnly || allHeaderState.applicableCount === 0}
            aria-label={t("selectAllMatrix")}
            onChange={(e) => setAllForFiltered(e.target.checked)}
          />
          <span className="text-xs font-medium whitespace-nowrap">{t("colAll")}</span>
        </div>
      ),
      key: "all",
      align: /** @type {const} */ ("center"),
      width: 72,
      render: (_value, record) => {
        const state = rowAllCheckState(record);
        if (state.applicableCount === 0) {
          return (
            <Typography.Text type="secondary" aria-label={t("actionNotApplicable")}>
              —
            </Typography.Text>
          );
        }
        return (
          <Checkbox
            checked={state.checked}
            indeterminate={state.indeterminate}
            disabled={readOnly}
            aria-label={t("selectAllRow", {
              resource: resourceName(record),
            })}
            onChange={(e) => setAllForRow(toId(record.permission_id), e.target.checked)}
          />
        );
      },
    },
    ...flags.map((flag) => {
      const state = columnCheckState(filteredRows, flag);
      return {
        title: (
          <div className="flex flex-col items-center gap-1">
            <Checkbox
              checked={state.checked}
              indeterminate={state.indeterminate}
              disabled={readOnly || state.applicableCount === 0}
              aria-label={t("selectAllAction", { action: t(`action_${flag}`) })}
              onChange={(e) => setFlagForFiltered(flag, e.target.checked)}
            />
            <span className="text-xs font-medium whitespace-nowrap">
              {t(`action_${flag}`)}
            </span>
          </div>
        ),
        key: flag,
        dataIndex: flag,
        align: /** @type {const} */ ("center"),
        width: 88,
        render: (value, record) =>
          rowAllowsFlag(record, flag) ? (
            <Checkbox
              checked={Boolean(value)}
              disabled={readOnly}
              aria-label={`${resourceName(record)} — ${t(`action_${flag}`)}`}
              onChange={(e) =>
                setFlag(toId(record.permission_id), flag, e.target.checked)
              }
            />
          ) : (
            <Typography.Text type="secondary" aria-label={t("actionNotApplicable")}>
              —
            </Typography.Text>
          ),
      };
    }),
  ];

  return (
    <div ref={boxRef} className="h-full min-h-0 min-w-0">
      <Table
        size="middle"
        rowKey={(r) => String(r.permission_id)}
        columns={columns}
        dataSource={filteredRows}
        pagination={false}
        sticky
        scroll={{ x: 1100, y: bodyHeight ?? "calc(100dvh - 14rem)" }}
        locale={{ emptyText: t("emptyMatrix") }}
        className="permissions-matrix-table min-w-0"
      />
    </div>
  );
}
