"use client";
import { toId } from "@/shared/utils/id";

/**
 * General tab form — name, type, category, brand, UOM, VAT, pricing, and related fields.
 *
 * Used by:
 * - drawer/hooks/useItemDrawerTabItems.js
 */

import { RESTAURANT_FEATURES } from "@/lib/business-profile";
import { inventoryCostingMethodOptions } from "@/lib/inventory-costing";
import LookupSelectWithCreate from "@/shared/components/resource-drawer/LookupSelectWithCreate";
import LookupTreeSelectWithCreate from "@/shared/components/resource-drawer/LookupTreeSelectWithCreate";
import ResourceDrawerFieldLabel from "@/shared/components/resource-drawer/ResourceDrawerFieldLabel";
import TenantNumberInput from "@/shared/components/inputs/TenantNumberInput";
import ScalePluField from "./ScalePluField";
import { fetchAssetCategories } from "@/features/fixed-assets/api/fixedAssets.api";
import { useQuery } from "@tanstack/react-query";
import { Col, ColorPicker, Divider, Form, Input, Row, Select, Switch } from "antd";
import { useEffect } from "react";
import {
  ITEM_COLOR_PATTERN,
  ITEM_LOOKUP_ADD_UNIT_GROUP,
  ITEM_LOOKUP_ADD_BRAND,
  ITEM_LOOKUP_ADD_CATEGORY,
  ITEM_LOOKUP_ADD_VAT_GROUP,
} from "../../../utils/itemDrawerConstants";

const { TextArea } = Input;

/**
 * @param {{
 *   form: import("antd").FormInstance;
 *   readOnly: boolean;
 *   t: (key: string) => string;
 *   itemTypeOptions: { value: number; label: string; code: string }[];
 *   categoryTreeData: import("antd").TreeSelectProps["treeData"];
 *   brandOptions: { value: number; label: string }[];
 *   unitGroupOptions: { value: number; label: string }[];
 *   vatGroupOptions: { value: number; label: string }[];
 *   itemTypesPending?: boolean;
 *   categoriesPending?: boolean;
 *   brandsPending?: boolean;
 *   unitGroupsPending?: boolean;
 *   vatGroupsPending?: boolean;
 *   onItemTypeChange?: (typeId: number | undefined) => void;
 *   onOpenCategoryDrawer?: () => void;
 *   onOpenBrandDrawer?: () => void;
 *   onOpenUnitGroupDrawer?: () => void;
 *   onOpenVatGroupDrawer?: () => void;
 *   itemId?: string | number | null;
 * }} props
 */
export default function ItemDrawerGeneralForm({
  form,
  readOnly,
  t,
  itemTypeOptions,
  categoryTreeData,
  brandOptions,
  unitGroupOptions,
  vatGroupOptions,
  itemTypesPending,
  categoriesPending,
  brandsPending,
  unitGroupsPending,
  vatGroupsPending,
  onItemTypeChange,
  onOpenCategoryDrawer,
  onOpenBrandDrawer,
  onOpenUnitGroupDrawer,
  onOpenVatGroupDrawer,
  itemId = null,
}) {
  const isActive = Form.useWatch("is_active", form);
  const allowSale = Form.useWatch("allow_sale", form);
  const scaleItem = Form.useWatch("is_scale_item", form);
  const qrEnabled = Form.useWatch("qr_enabled", form);
  const trackInventory = Form.useWatch("track_inventory", form);
  const costingMethodLocked = Form.useWatch("costing_method_locked", { form, preserve: true }) === true;
  const trackLots = Form.useWatch("track_lots", form);
  const trackSerials = Form.useWatch("track_serials", form);
  const landedCost = Form.useWatch("is_landed_cost", form);
  const fixedAsset = Form.useWatch("is_fixed_asset", form);
  const itemTypeId = Form.useWatch("item_type_id", form);
  const allowReturn = Form.useWatch("allow_return", form);
  // PRODUCE items may be made when sold (their recipe's ingredients leave stock, not the item).
  const typeCode = String((itemTypeOptions ?? []).find((o) => String(o.value) === String(itemTypeId))?.code ?? "").toUpperCase();
  const isProduce = typeCode === "PRODUCE";
  const hasGoods = trackInventory === true || isProduce || typeCode === "BUNDLE";
  const categories = useQuery({
    queryKey: ["tenant", "fixed-asset-categories", "item-form"],
    queryFn: () => fetchAssetCategories({ per_page: 100, active: true }),
    enabled: trackInventory === false && fixedAsset === true,
  });
  const optionalSuffix = t("fieldOptionalSuffix");
  const showPosSection = allowSale !== false;

  useEffect(() => {
    if (allowSale === false) {
      form.setFieldsValue({
        ticket_name: undefined,
        kitchen_name: undefined,
        send_to_kitchen: false,
        qr_enabled: false,
        qr_description: undefined,
        pos_name: undefined,
        color: undefined,
        is_scale_item: false,
      });
    }
  }, [allowSale, form]);

  useEffect(() => {
    if (qrEnabled === false) {
      form.setFieldsValue({ qr_description: undefined });
    }
  }, [qrEnabled, form]);

  useEffect(() => {
    if (trackInventory === false) {
      form.setFieldsValue({ costing_method: "", track_lots: false, track_serials: false, warranty_months: null });
    }
  }, [trackInventory, form]);

  return (
    <Form
      form={form}
      layout="vertical"
      disabled={readOnly}
      requiredMark={false}
      className="item-general-form"
    >
      <Row gutter={[24, 0]}>
        <Col xs={24} md={8}>
          <Form.Item
            name="item_code"
            label={<ResourceDrawerFieldLabel text={t("fieldItemCode")} optional optionalSuffix={optionalSuffix} />}
          >
            <Input placeholder={t("fieldItemCodePlaceholder")} />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item
            name="name"
            label={<ResourceDrawerFieldLabel text={t("fieldName")} required />}
            rules={[{ required: true, message: t("fieldNameRequired") }]}
          >
            <Input placeholder={t("fieldNamePlaceholder")} />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item
            name="sku"
            label={<ResourceDrawerFieldLabel text={t("fieldSku")} optional optionalSuffix={optionalSuffix} />}
          >
            <Input placeholder={t("fieldSkuPlaceholder")} />
          </Form.Item>
        </Col>
        <Col xs={24} md={scaleItem ? 8 : 12}>
          <Form.Item
            name="item_type_id"
            label={<ResourceDrawerFieldLabel text={t("fieldItemType")} required />}
            rules={[{ required: true, message: t("fieldItemTypeRequired") }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              loading={itemTypesPending}
              options={itemTypeOptions}
              placeholder={t("fieldItemTypePlaceholder")}
              onChange={(v) => onItemTypeChange?.(v)}
            />
          </Form.Item>
        </Col>
        <Col xs={24} md={scaleItem ? 8 : 12}>
          <Form.Item
            name="plu_code"
            label={
              scaleItem ? (
                <ResourceDrawerFieldLabel text={t("fieldPlu")} help={t("fieldPluScaleHelp")} required />
              ) : (
                <ResourceDrawerFieldLabel text={t("fieldPlu")} optional optionalSuffix={optionalSuffix} />
              )
            }
            rules={
              scaleItem
                ? [
                    { required: true, message: t("fieldPluScaleRequired") },
                    { pattern: /^\d{1,20}$/, message: t("fieldPluScaleDigits") },
                  ]
                : undefined
            }
          >
            <ScalePluField form={form} readOnly={readOnly} scaleItem={Boolean(scaleItem)} itemId={itemId} t={t} placeholder={t("fieldPluPlaceholder")} />
          </Form.Item>
        </Col>
        {scaleItem ? (
          <Col xs={24} md={8}>
            <Form.Item
              name="shelf_life_days"
              label={<ResourceDrawerFieldLabel text={t("fieldShelfLife")} help={t("fieldShelfLifeHelp")} optional optionalSuffix={optionalSuffix} />}
            >
              <TenantNumberInput kind="integer" min={0} max={3650} className="w-full" placeholder={t("fieldShelfLifePlaceholder")} />
            </Form.Item>
          </Col>
        ) : null}
        <Col xs={24} md={12}>
          <LookupSelectWithCreate
            form={form}
            name="unit_group_id"
            label={<ResourceDrawerFieldLabel text={t("fieldUnitGroup")} required />}
            readOnly={readOnly}
            addNewSentinel={ITEM_LOOKUP_ADD_UNIT_GROUP}
            addNewLabel={t("fieldUnitGroupAddNew")}
            onAddNew={onOpenUnitGroupDrawer}
            addNewAsLink
            rules={[{ required: true, message: t("fieldUnitGroupRequired") }]}
            options={unitGroupOptions}
            loading={unitGroupsPending}
            placeholder={t("fieldUnitGroupPlaceholder")}
            allowClear={false}
          />
        </Col>
        <Col xs={24} md={12}>
          <LookupSelectWithCreate
            form={form}
            name="vat_group_id"
            label={<ResourceDrawerFieldLabel text={t("fieldVatGroup")} optional optionalSuffix={optionalSuffix} />}
            readOnly={readOnly}
            addNewSentinel={ITEM_LOOKUP_ADD_VAT_GROUP}
            addNewLabel={t("fieldVatGroupAddNew")}
            onAddNew={onOpenVatGroupDrawer}
            addNewAsLink
            options={vatGroupOptions}
            loading={vatGroupsPending}
            placeholder={t("fieldVatGroupPlaceholder")}
          />
        </Col>
        <Col xs={24} md={12}>
          <LookupTreeSelectWithCreate
            form={form}
            name="category_id"
            label={<ResourceDrawerFieldLabel text={t("fieldCategory")} optional optionalSuffix={optionalSuffix} />}
            readOnly={readOnly}
            addNewSentinel={ITEM_LOOKUP_ADD_CATEGORY}
            addNewLabel={t("fieldCategoryAddNew")}
            onAddNew={onOpenCategoryDrawer}
            addNewAsLink
            treeData={categoryTreeData}
            loading={categoriesPending}
            placeholder={t("fieldCategoryPlaceholder")}
          />
        </Col>
        <Col xs={24} md={12}>
          <LookupSelectWithCreate
            form={form}
            name="brand_id"
            label={<ResourceDrawerFieldLabel text={t("fieldBrand")} optional optionalSuffix={optionalSuffix} />}
            readOnly={readOnly}
            addNewSentinel={ITEM_LOOKUP_ADD_BRAND}
            addNewLabel={t("fieldBrandAddNew")}
            onAddNew={onOpenBrandDrawer}
            addNewAsLink
            options={brandOptions}
            loading={brandsPending}
            placeholder={t("fieldBrandPlaceholder")}
          />
        </Col>
        <Col span={24}>
          <Form.Item
            name="description"
            label={<ResourceDrawerFieldLabel text={t("fieldDescription")} optional optionalSuffix={optionalSuffix} />}
          >
            <TextArea rows={4} placeholder={t("fieldDescriptionPlaceholder")} />
          </Form.Item>
        </Col>
      </Row>

      <Divider className="item-general-form-section-divider" titlePlacement="start" plain>
        {t("sectionInventory")}
      </Divider>
      <div className="item-general-form-toggles item-general-form-toggles--compact" role="group" aria-label={t("sectionInventory")}>
        <div className="item-general-form-toggle-cell">
          <ResourceDrawerFieldLabel text={t("fieldTrackInventory")} help={t("fieldTrackInventoryHelp")} />
          <Form.Item name="track_inventory" valuePropName="checked" noStyle>
            <Switch />
          </Form.Item>
        </div>
        {trackInventory ? (
          <div className="item-general-form-toggle-cell">
            <ResourceDrawerFieldLabel text={t("fieldTrackLots")} help={t("fieldTrackLotsHelp")} />
            <Form.Item name="track_lots" valuePropName="checked" noStyle>
              <Switch disabled={trackSerials === true} />
            </Form.Item>
          </div>
        ) : null}
        {trackInventory ? (
          <div className="item-general-form-toggle-cell">
            <ResourceDrawerFieldLabel text={t("fieldTrackSerials")} help={t("fieldTrackSerialsHelp")} />
            <Form.Item name="track_serials" valuePropName="checked" noStyle>
              <Switch disabled={trackLots === true || scaleItem === true} />
            </Form.Item>
          </div>
        ) : null}
        {trackInventory && !trackLots && !trackSerials ? (
          <div className="item-general-form-toggle-cell">
            <ResourceDrawerFieldLabel text={t("fieldNegativeStock")} help={t("fieldNegativeStockHelp")} />
            <Form.Item name="negative_stock" noStyle>
              <Select
                className="min-w-[150px]"
                options={[
                  { value: "", label: t("negativeStockInherit") },
                  { value: "allow", label: t("negativeStockAllow") },
                  { value: "never", label: t("negativeStockNever") },
                ]}
              />
            </Form.Item>
          </div>
        ) : null}
        {isProduce ? (
          <div className="item-general-form-toggle-cell">
            <ResourceDrawerFieldLabel text={t("fieldMakeOnSale")} help={t("fieldMakeOnSaleHelp")} />
            <Form.Item name="make_on_sale" valuePropName="checked" noStyle>
              <Switch />
            </Form.Item>
          </div>
        ) : null}
        {allowSale !== false ? (
          <div className="item-general-form-toggle-cell">
            <ResourceDrawerFieldLabel text={t("fieldScaleItem")} help={t("fieldScaleItemHelp")} />
            <Form.Item name="is_scale_item" valuePropName="checked" noStyle>
              <Switch disabled={trackSerials === true} />
            </Form.Item>
          </div>
        ) : null}
        {trackInventory ? null : (
          <>
            {fixedAsset !== true ? (
              <div className="item-general-form-toggle-cell">
                <ResourceDrawerFieldLabel text={t("fieldLandedCost")} help={t("fieldLandedCostHelp")} />
                <Form.Item name="is_landed_cost" valuePropName="checked" noStyle>
                  <Switch />
                </Form.Item>
              </div>
            ) : null}
            {landedCost !== true ? (
              <div className="item-general-form-toggle-cell">
                <ResourceDrawerFieldLabel text={t("fieldFixedAsset")} help={t("fieldFixedAssetHelp")} />
                <Form.Item name="is_fixed_asset" valuePropName="checked" noStyle>
                  <Switch />
                </Form.Item>
              </div>
            ) : null}
          </>
        )}
      </div>
      {!trackInventory && fixedAsset ? (
        <Form.Item name="fixed_asset_category_id" label={t("fieldFixedAssetCategory")} rules={[{ required: true }]}>
          <Select
            showSearch
            optionFilterProp="label"
            options={(categories.data?.rows ?? []).map((row) => ({ value: toId(row.id), label: `${row.code} — ${row.name}` }))}
          />
        </Form.Item>
      ) : null}
      {hasGoods && allowSale !== false && allowReturn !== false ? (
        <Form.Item
          name="return_default"
          label={<ResourceDrawerFieldLabel text={t("fieldReturnDefault")} help={t("fieldReturnDefaultHelp")} optional optionalSuffix={optionalSuffix} />}
        >
          <Select
            allowClear
            placeholder={t("returnDefaultBranch")}
            options={[
              { value: "restock", label: t("returnRestock") },
              { value: "waste", label: t("returnWaste") },
            ]}
          />
        </Form.Item>
      ) : null}
      {trackInventory ? (
        <Row gutter={[24, 0]} className="item-general-form-inventory-fields">
          <Col xs={24} md={12}>
            <Form.Item
              name="costing_method"
              label={
                <ResourceDrawerFieldLabel
                  text={t("fieldCostingMethod")}
                  optional
                  optionalSuffix={optionalSuffix}
                />
              }
              extra={costingMethodLocked ? t("fieldCostingMethodLocked") : t("fieldCostingMethodHelp")}
            >
              <Select
                disabled={readOnly || costingMethodLocked}
                options={inventoryCostingMethodOptions(t, { includeInherit: true })}
                placeholder={t("costingMethodInherit")}
              />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item
              name="weight"
              label={<ResourceDrawerFieldLabel text={t("fieldWeight")} optional optionalSuffix={optionalSuffix} />}
              extra={t("fieldWeightHelp")}
            >
              <TenantNumberInput kind="quantity" decimals={3} min={0} className="w-full" addonAfter="kg" />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item
              name="volume"
              label={<ResourceDrawerFieldLabel text={t("fieldVolume")} optional optionalSuffix={optionalSuffix} />}
              extra={t("fieldVolumeHelp")}
            >
              <TenantNumberInput kind="quantity" decimals={3} min={0} className="w-full" addonAfter="m³" />
            </Form.Item>
          </Col>
          {trackSerials ? (
            <Col xs={12} md={6}>
              <Form.Item
                name="warranty_months"
                label={
                  <ResourceDrawerFieldLabel
                    text={t("fieldWarrantyMonths")}
                    help={t("fieldWarrantyMonthsHelp")}
                    optional
                    optionalSuffix={optionalSuffix}
                  />
                }
              >
                <TenantNumberInput kind="quantity" decimals={0} min={0} max={600} className="w-full" addonAfter={t("warrantyMonthsUnit")} />
              </Form.Item>
            </Col>
          ) : null}
        </Row>
      ) : null}

      {showPosSection ? (
        <>
          <Divider className="item-general-form-section-divider" titlePlacement="start" plain>
            {t(RESTAURANT_FEATURES ? "sectionPosKitchen" : "sectionPos")}
          </Divider>
          <Row gutter={[24, 0]}>
            {RESTAURANT_FEATURES ? (
            <Col xs={24} md={12}>
              <Form.Item
                name="ticket_name"
                label={
                  <ResourceDrawerFieldLabel text={t("fieldTicketName")} optional optionalSuffix={optionalSuffix} />
                }
              >
                <Input placeholder={t("fieldTicketNamePlaceholder")} maxLength={120} />
              </Form.Item>
            </Col>
            ) : null}
            {RESTAURANT_FEATURES ? (
            <Col xs={24} md={12}>
              <Form.Item
                name="kitchen_name"
                label={
                  <ResourceDrawerFieldLabel text={t("fieldKitchenName")} optional optionalSuffix={optionalSuffix} />
                }
              >
                <Input placeholder={t("fieldKitchenNamePlaceholder")} maxLength={120} />
              </Form.Item>
            </Col>
            ) : null}
            <Col xs={24} md={12}>
              <Form.Item
                name="pos_name"
                label={
                  <ResourceDrawerFieldLabel text={t("fieldPosName")} optional optionalSuffix={optionalSuffix} />
                }
              >
                <Input placeholder={t("fieldPosNamePlaceholder")} maxLength={255} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                name="color"
                label={
                  <ResourceDrawerFieldLabel text={t("fieldColor")} optional optionalSuffix={optionalSuffix} />
                }
                rules={[
                  {
                    validator: (_, value) => {
                      const v = typeof value === "string" ? value : String(value ?? "");
                      if (!v.trim()) return Promise.resolve();
                      if (!ITEM_COLOR_PATTERN.test(v)) {
                        return Promise.reject(new Error(t("fieldColorInvalid")));
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
                getValueFromEvent={(color, cssString) => {
                  if (typeof cssString === "string" && cssString.startsWith("#")) return cssString;
                  if (typeof color === "string" && color.startsWith("#")) return color;
                  if (color && typeof color.toHexString === "function") return color.toHexString();
                  return undefined;
                }}
              >
                <ColorPicker format="hex" showText allowClear className="w-full" />
              </Form.Item>
            </Col>
            {RESTAURANT_FEATURES ? (
            <Col xs={24} md={12}>
              <div className="item-general-form-toggle-cell">
                <ResourceDrawerFieldLabel text={t("fieldSendToKitchen")} help={t("fieldSendToKitchenHelp")} />
                <Form.Item name="send_to_kitchen" valuePropName="checked" noStyle>
                  <Switch />
                </Form.Item>
              </div>
            </Col>
            ) : null}
            {RESTAURANT_FEATURES ? (
            <Col xs={24} md={12}>
              <div className="item-general-form-toggle-cell">
                <ResourceDrawerFieldLabel text={t("fieldQrEnabled")} help={t("fieldQrEnabledHelp")} />
                <Form.Item name="qr_enabled" valuePropName="checked" noStyle>
                  <Switch />
                </Form.Item>
              </div>
            </Col>
            ) : null}
            {RESTAURANT_FEATURES ? (
            <Col span={24}>
              <Form.Item
                name="qr_description"
                label={<ResourceDrawerFieldLabel text={t("fieldQrDescription")} required={qrEnabled === true} />}
                rules={[
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!getFieldValue("allow_sale") || !getFieldValue("qr_enabled")) {
                        return Promise.resolve();
                      }
                      if (String(value ?? "").trim().length > 0) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error(t("fieldQrDescriptionRequired")));
                    },
                  }),
                ]}
              >
                <TextArea
                  rows={3}
                  disabled={qrEnabled !== true}
                  placeholder={t("fieldQrDescriptionPlaceholder")}
                  maxLength={1000}
                  showCount
                />
              </Form.Item>
            </Col>
            ) : null}
          </Row>
        </>
      ) : null}

      <div className="item-general-form-toggles item-general-form-toggles--compact" role="group" aria-label={t("fieldStatus")}>
        <div className="item-general-form-toggle-cell">
          <ResourceDrawerFieldLabel text={t("fieldAllowSale")} help={t("fieldAllowSaleHelp")} />
          <Form.Item name="allow_sale" valuePropName="checked" noStyle>
            <Switch />
          </Form.Item>
        </div>
        <div className="item-general-form-toggle-cell">
          <ResourceDrawerFieldLabel text={t("fieldAllowPurchase")} help={t("fieldAllowPurchaseHelp")} />
          <Form.Item name="allow_purchase" valuePropName="checked" noStyle>
            <Switch />
          </Form.Item>
        </div>
        <div className="item-general-form-toggle-cell">
          <ResourceDrawerFieldLabel text={t("fieldAllowReturn")} help={t("fieldAllowReturnHelp")} />
          <Form.Item name="allow_return" valuePropName="checked" noStyle>
            <Switch />
          </Form.Item>
        </div>
        {allowSale !== false ? (
          <>
            <div className="item-general-form-toggle-cell">
              <ResourceDrawerFieldLabel text={t("fieldOpenPrice")} help={t("fieldOpenPriceHelp")} />
              <Form.Item name="open_price" valuePropName="checked" noStyle>
                <Switch />
              </Form.Item>
            </div>
            <div className="item-general-form-toggle-cell">
              <ResourceDrawerFieldLabel text={t("fieldAllowPriceChange")} help={t("fieldAllowPriceChangeHelp")} />
              <Form.Item name="allow_price_change" valuePropName="checked" noStyle>
                <Switch />
              </Form.Item>
            </div>
            <div className="item-general-form-toggle-cell">
              <ResourceDrawerFieldLabel text={t("fieldAllowDiscount")} help={t("fieldAllowDiscountHelp")} />
              <Form.Item name="allow_discount" valuePropName="checked" noStyle>
                <Switch />
              </Form.Item>
            </div>
          </>
        ) : null}
        <div className="item-general-form-toggle-cell item-general-form-toggle-cell--status">
          <ResourceDrawerFieldLabel text={t("fieldStatus")} help={t("fieldStatusHelp")} />
          <div className="item-general-form-status-control">
            <Form.Item name="is_active" valuePropName="checked" noStyle>
              <Switch />
            </Form.Item>
            <span className="item-general-form-status-text">
              {isActive ? t("statusActive") : t("statusInactive")}
            </span>
          </div>
        </div>
      </div>
    </Form>
  );
}
