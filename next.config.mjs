import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.js");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Build folder; NEXT_DIST_DIR lets a second build (e.g. a local-install test build) live beside
  // the dev server's `.next` without touching it.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Enables smaller Docker images (`Dockerfile` copies `.next/standalone`).
  output: "standalone",
  experimental: {
    // Lowers peak Webpack memory during dev/build (Next.js 15+).
    webpackMemoryOptimizations: true,
    // Tree-shake heavy UI packages instead of pulling full barrels.
    optimizePackageImports: ["antd", "@ant-design/icons"],
  },
};

export default withNextIntl(nextConfig);
