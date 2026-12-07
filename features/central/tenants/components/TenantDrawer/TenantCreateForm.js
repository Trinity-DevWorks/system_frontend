"use client";

import { useCentralPlanOptions } from "@/features/central/plans/components/PlanSelect";
import ModulePagePicker from "@/features/central/modules/components/ModulePagePicker";
import { fetchCentralModules } from "@/features/central/modules/api/modules.api";
import { CENTRAL_MODULES_QUERY_KEY } from "@/features/central/modules/queries/modulesQueryKeys";
import { QUERY_STALE_TIME } from "@/lib/queryStaleTime";
import { useQuery } from "@tanstack/react-query";
import { Divider, Form, Input, Typography } from "antd";
import { useMemo } from "react";
import { sortModuleCatalog } from "../../utils/tenantDrawerUtils";
import TenantSubscriptionFields from "./TenantSubscriptionFields";

/**
 * Provision form: workspace name, domain (e.g. `acme.localhost`), owner credentials, the modules and
 * pages the tenant gets, then the plan (Basic / Pro / …: limits only) with its subscription period.
 *
 * @param {{
 *   form: import("antd").FormInstance;
 *   t: (key: string) => string;
 * }} props
 */
export default function TenantCreateForm({ form, t }) {
  const modulesQuery = useQuery({
    queryKey: CENTRAL_MODULES_QUERY_KEY,
    queryFn: fetchCentralModules,
    staleTime: QUERY_STALE_TIME.default,
  });
  const catalog = useMemo(
    () => sortModuleCatalog(Array.isArray(modulesQuery.data) ? modulesQuery.data : []),
    [modulesQuery.data],
  );
  const { plans } = useCentralPlanOptions();
  const planId = Form.useWatch("plan_id", form);
  const plan = useMemo(() => plans.find((p) => Number(p.id) === Number(planId)) ?? null, [plans, planId]);

  return (
    <Form form={form} layout="vertical" requiredMark="optional">
      <Form.Item
        name="name"
        label={t("fieldName")}
        rules={[
          { required: true, whitespace: true, message: t("fieldNameRequired") },
          { max: 255, message: t("fieldNameMax") },
        ]}
      >
        <Input autoComplete="off" />
      </Form.Item>
      <Form.Item
        name="domain"
        label={t("fieldDomain")}
        extra={t("fieldDomainHint")}
        rules={[
          { required: true, whitespace: true, message: t("fieldDomainRequired") },
          { max: 255, message: t("fieldDomainMax") },
        ]}
      >
        <Input autoComplete="off" placeholder={t("fieldDomainPlaceholder")} />
      </Form.Item>
      <Form.Item
        name="email"
        label={t("fieldOwnerEmail")}
        extra={t("fieldOwnerEmailHint")}
        rules={[
          { required: true, message: t("fieldOwnerEmailRequired") },
          { type: "email", message: t("fieldOwnerEmailInvalid") },
          { max: 255, message: t("fieldOwnerEmailMax") },
        ]}
      >
        <Input autoComplete="off" />
      </Form.Item>
      <Form.Item
        name="password"
        label={t("fieldPassword")}
        rules={[
          { required: true, message: t("fieldPasswordRequired") },
          { min: 8, message: t("fieldPasswordMin") },
        ]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>
      <Form.Item
        name="password_confirmation"
        label={t("fieldPasswordConfirmation")}
        dependencies={["password"]}
        rules={[
          { required: true, message: t("fieldPasswordConfirmationRequired") },
          ({ getFieldValue }) => ({
            validator(_, value) {
              if (!value || getFieldValue("password") === value) return Promise.resolve();
              return Promise.reject(new Error(t("fieldPasswordMismatch")));
            },
          }),
        ]}
      >
        <Input.Password autoComplete="new-password" />
      </Form.Item>

      <Divider titlePlacement="start">{t("sectionModules")}</Divider>
      <Typography.Paragraph type="secondary" className="!-mt-2 text-xs">
        {t("sectionModulesHint")}
      </Typography.Paragraph>
      <Form.Item name="modules" className="!mb-4">
        <ModulePagePicker catalog={catalog} loading={modulesQuery.isPending} plan={plan} />
      </Form.Item>

      <Divider titlePlacement="start">{t("sectionSubscription")}</Divider>
      <TenantSubscriptionFields form={form} t={t} />
    </Form>
  );
}
