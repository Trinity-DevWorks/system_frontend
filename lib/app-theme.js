import { theme as antdTheme } from "antd";

/**
 * ERP brand palette from the auth screens: navy rail, slate surfaces, sky accents.
 * Seed values only — UI should consume Ant Design tokens or CSS variables, not these hexes.
 */
export const APP_PALETTE = {
  navyDeep: "#0A1628",
  navy: "#0F172A",
  navyMid: "#1E3A5F",
  primaryLight: "#1D4E89",
  primaryDark: "#3B82F6",
  accent: "#2563EB",
  accentDark: "#60A5FA",
  sky: "#38BDF8",
  pageLight: "#F8FAFC",
  pageDark: "#0B0F19",
  containerLight: "#FFFFFF",
  containerDark: "#111827",
  elevatedDark: "#1E293B",
  textLight: "#0F172A",
  textDark: "#F1F5F9",
  mutedLight: "#64748B",
  mutedDark: "#94A3B8",
  borderLight: "#E2E8F0",
  borderDark: "#334155",
  success: "#059669",
  warning: "#D97706",
  error: "#DC2626",
};

/**
 * Platform console (central domain) identity: plum rail, violet primary,
 * fuchsia accents. Only the hues that differ from APP_PALETTE are listed.
 */
export const CENTRAL_PALETTE = {
  ...APP_PALETTE,
  navyDeep: "#140A24",
  navy: "#1E1033",
  navyMid: "#3B1F66",
  primaryLight: "#6D28D9",
  primaryDark: "#8B5CF6",
  accent: "#7C3AED",
  accentDark: "#A78BFA",
  sky: "#E879F9",
  pageLight: "#FAF8FF",
  pageDark: "#0D0A14",
  containerDark: "#16111F",
  elevatedDark: "#241B33",
  textLight: "#1C1030",
  textDark: "#F5F3FF",
  mutedLight: "#6B6280",
  mutedDark: "#A59FB8",
  borderLight: "#E7E2F3",
  borderDark: "#3A3050",
};

/**
 * @param {"central" | "tenant"} [surface]
 */
export function paletteForSurface(surface) {
  return surface === "central" ? CENTRAL_PALETTE : APP_PALETTE;
}

/** Default swatch for new category records — brand accent, not chrome. */
export const DEFAULT_CATEGORY_COLOR = APP_PALETTE.accent;

/**
 * @param {string} hex
 * @param {number} alpha
 */
function hexToRgba(hex, alpha) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  const n = Number.parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * CSS custom properties for Tailwind / globals.css.
 * Navy/sky stay constant (login rail); brand/page colors follow light|dark.
 *
 * @param {boolean} isDark
 * @param {"central" | "tenant"} [surface]
 * @returns {Record<string, string>}
 */
export function getAppCssVars(isDark, surface = "tenant") {
  const palette = paletteForSurface(surface);
  return {
    "--app-page-bg": isDark ? palette.pageDark : palette.pageLight,
    "--app-page-fg": isDark ? palette.textDark : palette.textLight,
    "--app-brand": isDark ? palette.primaryDark : palette.primaryLight,
    "--app-brand-accent": isDark ? palette.accentDark : palette.accent,
    "--app-navy": palette.navy,
    "--app-navy-deep": palette.navyDeep,
    "--app-sky": palette.sky,
    "--app-success": palette.success,
    "--app-warning": palette.warning,
    "--app-error": palette.error,

    /* Module rail: a constant dark surface in both modes, so the workspace keeps
       the navy identity of the auth screens and the content stays the bright plane. */
    "--app-rail-bg": isDark ? palette.navyDeep : palette.navy,
    "--app-rail-fg": "rgba(255, 255, 255, 0.62)",
    "--app-rail-fg-strong": "#FFFFFF",
    "--app-rail-hover-bg": "rgba(255, 255, 255, 0.08)",
    "--app-rail-active-bg": isDark ? palette.primaryDark : palette.accent,
    "--app-rail-active-fg": "#FFFFFF",
    "--app-rail-border": "rgba(255, 255, 255, 0.08)",

    /* Elevation scale — chrome overlays (peeked panel, dropdowns) read as raised. */
    "--app-elevation-1": isDark
      ? "0 1px 2px rgba(0, 0, 0, 0.5)"
      : "0 1px 2px rgba(15, 23, 42, 0.06)",
    "--app-elevation-2": isDark
      ? "0 6px 16px rgba(0, 0, 0, 0.55)"
      : "0 6px 16px rgba(15, 23, 42, 0.1)",
    "--app-elevation-3": isDark
      ? "0 16px 40px rgba(0, 0, 0, 0.62)"
      : "0 16px 40px rgba(15, 23, 42, 0.16)",

    /* Scrollbar thumb base follows the palette's light-mode text tone. */
    "--app-scrollbar-thumb": isDark
      ? `color-mix(in srgb, ${palette.textDark} 20%, transparent)`
      : `color-mix(in srgb, ${palette.navy} 26%, transparent)`,
  };
}

/**
 * @param {boolean} isDark
 * @param {"central" | "tenant"} [surface]
 */
export function applyAppThemeToDocument(isDark, surface = "tenant") {
  const root = document.documentElement;
  const vars = getAppCssVars(isDark, surface);
  root.dataset.surface = surface;
  for (const [name, value] of Object.entries(vars)) {
    root.style.setProperty(name, value);
  }
  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "light";
}

/**
 * @param {boolean} isDark
 * @param {"central" | "tenant"} [surface]
 */
export function getAntdThemeConfig(isDark, surface = "tenant") {
  const palette = paletteForSurface(surface);
  const colorPrimary = isDark
    ? palette.primaryDark
    : palette.primaryLight;
  const colorInfo = isDark ? palette.primaryDark : palette.accent;
  const colorBgLayout = isDark ? palette.pageDark : palette.pageLight;
  const colorBgContainer = isDark
    ? palette.containerDark
    : palette.containerLight;
  const colorBgElevated = colorBgLayout;

  return {
    algorithm: isDark
      ? antdTheme.darkAlgorithm
      : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary,
      colorInfo,
      colorLink: colorInfo,
      colorSuccess: palette.success,
      colorWarning: palette.warning,
      colorError: palette.error,
      borderRadius: 8,
      borderRadiusLG: 12,
      colorBgLayout,
      colorBgContainer,
      colorBgElevated,
      colorText: isDark ? palette.textDark : palette.textLight,
      colorTextSecondary: isDark ? palette.mutedDark : palette.mutedLight,
      colorBorder: isDark ? palette.borderDark : palette.borderLight,
      colorTextDisabled: isDark ? "rgba(255, 255, 255, 0.5)" : "rgba(15, 23, 42, 0.5)",
      colorTextPlaceholder: isDark ? "rgba(255, 255, 255, 0.4)" : "rgba(15, 23, 42, 0.4)",
      fontFamily: "var(--font-locale, system-ui), system-ui, sans-serif",
      controlOutline: hexToRgba(colorPrimary, isDark ? 0.28 : 0.22),
    },
    components: {
      Layout: {
        bodyBg: colorBgLayout,
        headerBg: colorBgContainer,
        siderBg: colorBgContainer,
      },
      Button: {
        primaryShadow: `0 2px 8px ${hexToRgba(colorPrimary, isDark ? 0.28 : 0.2)}`,
        borderRadius: 8,
      },
      Menu: {
        itemBorderRadius: 10,
      },
      Card: {
        borderRadiusLG: 12,
      },
      Input: {
        activeBorderColor: colorPrimary,
        hoverBorderColor: isDark ? palette.mutedLight : palette.mutedDark,
      },
      Drawer: {
        colorBgElevated,
        colorBgMask: isDark ? "rgba(0, 0, 0, 0.45)" : "rgba(15, 23, 42, 0.35)",
      },
      Popover: {
        colorBgElevated,
      },
      Dropdown: {
        colorBgElevated,
      },
      Modal: {
        contentBg: colorBgElevated,
        headerBg: colorBgElevated,
        footerBg: colorBgElevated,
      },
    },
  };
}
