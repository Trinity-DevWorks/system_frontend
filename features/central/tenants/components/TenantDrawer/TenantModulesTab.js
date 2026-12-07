"use client";

import ModulePagePicker from "@/features/central/modules/components/ModulePagePicker";
import { normalizeModuleSelection } from "@/features/central/modules/utils/moduleSelection";
import { CENTRAL_MODULES_QUERY_KEY } from "@/features/central/modules/queries/modulesQueryKeys";
import { getLocalizedApiErrorMessage } from "@/lib/api-error-notify";
import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, App, Button, Spin, Typography } from "antd";
import { useMemo, useState } from "react";
import { fetchCentralTenantModules, updateCentralTenantModules } from "../../api/tenants.api";
import { centralTenantDetailQueryKey, centralTenantModulesQueryKey } from "../../queries/tenantsQueryKeys";
import { sortModuleCatalog } from "../../utils/tenantDrawerUtils";

/**
 * The tenant's modules and the pages switched off in each (chosen per tenant; the plan only sets
 * limits). Pages switched off disappear from the tenant's menu and API; roles keep their saved
 * permissions, so switching a page back on restores them.
 *
 * @param {{
 *   tenantId: string;
 *   canEdit: boolean;
 *   t: (key: string, values?: Record<string, unknown>) => string;
 *   tApiErrors: (key: string) => string;
 * }} props
 */
export default function TenantModulesTab({ tenantId, canEdit, t, tApiErrors }) {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: centralTenantModulesQueryKey(tenantId),
    queryFn: () => fetchCentralTenantModules(tenantId),
    staleTime: QUERY_STALE_TIME.default,
  });

  const saved = useMemo(() => normalizeModuleSelection(query.data?.selection ?? query.data?.modules), [query.data]);
  const catalog = useMemo(
    () => sortModuleCatalog(Array.isArray(query.data?.available) ? query.data.available : []),
    [query.data],
  );
  const summary = query.data?.price_summary;
  const plan = useMemo(
    () => (summary?.plan ? { ...summary.plan, billing_cycle: summary.billing_cycle } : null),
    [summary],
  );

  // `null` = not edited: show what is saved (also after a save or refetch).
  const [edited, setEdited] = useState(/** @type {import("@/features/central/modules/utils/moduleSelection").ModuleSelectionRow[] | null} */ (null));
  const draft = edited ?? saved;
  const dirty = JSON.stringify(normalizeModuleSelection(draft)) !== JSON.stringify(saved);

  const save = useMutation({
    mutationFn: () => updateCentralTenantModules(tenantId, normalizeModuleSelection(draft)),
    onSuccess: (data) => {
      queryClient.setQueryData(centralTenantModulesQueryKey(tenantId), data);
      setEdited(null);
      queryClient.invalidateQueries({ queryKey: centralTenantDetailQueryKey(tenantId) });
      queryClient.invalidateQueries({ queryKey: CENTRAL_MODULES_QUERY_KEY });
      message.success(t("modulesSaved"));
    },
    onError: (err) => message.error(getLocalizedApiErrorMessage(tApiErrors, err) || t("modulesSaveError")),
  });

  if (query.isPending) {
    return (
      <div className="flex min-h-32 items-center justify-center">
        <Spin />
      </div>
    );
  }

  if (query.isError) {
    return (
      <Alert
        type="error"
        showIcon
        title={t("modulesLoadError")}
        description={getLocalizedApiErrorMessage(tApiErrors, query.error)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Typography.Text type="secondary" className="text-xs">
        {t("modulesPerTenantHint")}
      </Typography.Text>
      <ModulePagePicker value={draft} onChange={setEdited} catalog={catalog} disabled={!canEdit} plan={plan} />
      {canEdit ? (
        <div className="flex justify-end gap-2">
          <Button disabled={!dirty || save.isPending} onClick={() => setEdited(null)}>
            {t("modulesReset")}
          </Button>
          <Button type="primary" disabled={!dirty} loading={save.isPending} onClick={() => save.mutate()}>
            {t("modulesSave")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
