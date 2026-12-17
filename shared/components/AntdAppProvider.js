"use client";

import { isRtlLocale } from "@/i18n/constants";
import { applyAppThemeToDocument, getAntdThemeConfig } from "@/lib/app-theme";
import {
  COLOR_MODE_DARK,
  COLOR_MODE_LIGHT,
  COLOR_MODE_SYSTEM,
  loadColorMode,
  saveColorMode,
} from "@/lib/color-mode";
import { ConfigProvider } from "antd";
import arEG from "antd/locale/ar_EG";
import enUS from "antd/locale/en_US";
import { useLocale } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import dayjs from "@/lib/dayjs";

/** antd's ar_EG has no Form.optional, so forms showed the English "(optional)". */
const arLocale = {
  ...arEG,
  Form: { ...arEG.Form, optional: "(اختياري)" },
};

const antdLocales = {
  en: enUS,
  ar: arLocale,
};

const dayjsLocales = {
  en: "en",
  ar: "ar",
};

const ThemeModeContext = createContext(null);

const colorModeListeners = new Set();

function notifyColorModeChange() {
  colorModeListeners.forEach((listener) => listener());
}

function subscribeColorMode(listener) {
  colorModeListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    colorModeListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const PREFERS_DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribePrefersDark(listener) {
  const media = window.matchMedia(PREFERS_DARK_QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function getPrefersDark() {
  return window.matchMedia(PREFERS_DARK_QUERY).matches;
}

function subscribeNoop() {
  return () => {};
}

/**
 * @param {"system" | "light" | "dark"} mode
 * @param {boolean} prefersDark
 * @returns {"light" | "dark"}
 */
function resolveColorMode(mode, prefersDark) {
  if (mode === COLOR_MODE_SYSTEM) {
    return prefersDark ? COLOR_MODE_DARK : COLOR_MODE_LIGHT;
  }
  return mode;
}

export function useThemeMode() {
  const ctx = useContext(ThemeModeContext);
  if (!ctx) {
    throw new Error("useThemeMode must be used within AntdAppProvider");
  }
  return ctx;
}

export default function AntdAppProvider({
  children,
  initialColorMode = COLOR_MODE_SYSTEM,
  initialResolvedColorMode = COLOR_MODE_LIGHT,
  surface = "tenant",
}) {
  const locale = useLocale();
  const direction = isRtlLocale(locale) ? "rtl" : "ltr";
  const antdLocale = antdLocales[locale] ?? enUS;

  // Server snapshots come from cookie-derived props so the hydration render
  // matches the SSR HTML; React then re-renders with the browser values
  // (localStorage / matchMedia) right after hydration.
  const colorMode = useSyncExternalStore(
    subscribeColorMode,
    loadColorMode,
    () => initialColorMode,
  );
  const systemPrefersDark = useSyncExternalStore(
    subscribePrefersDark,
    getPrefersDark,
    () => initialResolvedColorMode === COLOR_MODE_DARK,
  );
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  useEffect(() => {
    dayjs.locale(dayjsLocales[locale] ?? "en");
  }, [locale]);

  const resolvedColorMode = resolveColorMode(colorMode, systemPrefersDark);

  useEffect(() => {
    if (!hydrated) return;
    applyAppThemeToDocument(resolvedColorMode === COLOR_MODE_DARK, surface);
    saveColorMode(colorMode, resolvedColorMode);
  }, [hydrated, colorMode, resolvedColorMode, surface]);

  const setColorMode = useCallback(
    (mode) => {
      const value = parseIncomingMode(mode);
      saveColorMode(value, resolveColorMode(value, systemPrefersDark));
      notifyColorModeChange();
    },
    [systemPrefersDark],
  );

  const toggleColorMode = useCallback(() => {
    const currentResolved = resolveColorMode(colorMode, systemPrefersDark);
    const next =
      currentResolved === COLOR_MODE_DARK ? COLOR_MODE_LIGHT : COLOR_MODE_DARK;
    saveColorMode(next, next);
    notifyColorModeChange();
  }, [colorMode, systemPrefersDark]);

  const themeConfig = useMemo(
    () => getAntdThemeConfig(resolvedColorMode === COLOR_MODE_DARK, surface),
    [resolvedColorMode, surface],
  );

  const themeContextValue = useMemo(
    () => ({
      colorMode,
      resolvedColorMode,
      setColorMode,
      toggleColorMode,
      surface,
    }),
    [colorMode, resolvedColorMode, setColorMode, toggleColorMode, surface],
  );

  return (
    <ThemeModeContext.Provider value={themeContextValue}>
      <ConfigProvider
        direction={direction}
        locale={antdLocale}
        theme={themeConfig}
      >
        {children}
      </ConfigProvider>
    </ThemeModeContext.Provider>
  );
}

/**
 * @param {unknown} mode
 * @returns {"system" | "light" | "dark"}
 */
function parseIncomingMode(mode) {
  if (mode === COLOR_MODE_DARK || mode === COLOR_MODE_LIGHT || mode === COLOR_MODE_SYSTEM) {
    return mode;
  }
  return COLOR_MODE_SYSTEM;
}
