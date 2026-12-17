// Fonts ship with the app (no download at build or run time): Inter for English, Cairo for Arabic.
import "@fontsource-variable/inter";
import "@fontsource-variable/cairo";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { COLOR_MODE_BOOT_SCRIPT, resolvedColorModeFromCookieStore } from "@/lib/color-mode";
import { DRAWER_BACK_BOOT_SCRIPT } from "@/lib/drawer/drawerBackBootScript";
import { getHostSurface } from "@/lib/server/hostSurface";
import { SIDEBAR_COLLAPSE_BOOT_SCRIPT } from "@/lib/sidebar-collapse";
import { runtimeConfigScript } from "@/lib/runtime-config";
import { cookies } from "next/headers";
import "./globals.css";
import Providers from "./providers";

export default async function RootLayout({ children }) {
  const jar = await cookies();
  const isDark = resolvedColorModeFromCookieStore(jar) === "dark";
  const surface = await getHostSurface();

  return (
    <html
      lang="en"
      className={isDark ? "dark" : undefined}
      data-surface={surface}
      suppressHydrationWarning
    >
      <head>
        {/* Runtime settings (local install tenant, API port) — first, before any app code. */}
        <script dangerouslySetInnerHTML={{ __html: runtimeConfigScript() }} />
        <script
          dangerouslySetInnerHTML={{ __html: COLOR_MODE_BOOT_SCRIPT }}
        />
        <script
          dangerouslySetInnerHTML={{ __html: SIDEBAR_COLLAPSE_BOOT_SCRIPT }}
        />
        <script dangerouslySetInnerHTML={{ __html: DRAWER_BACK_BOOT_SCRIPT }} />
      </head>
      <body
        className="min-h-full flex flex-col antialiased"
        suppressHydrationWarning
      >
        <AntdRegistry>
          <Providers>{children}</Providers>
        </AntdRegistry>
      </body>
    </html>
  );
}
