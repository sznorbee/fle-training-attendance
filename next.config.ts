import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Large CommonJS packages: load them from node_modules at runtime.
  serverExternalPackages: ["exceljs", "@react-pdf/renderer"],
  // The report fonts and logos are read from disk at runtime, so ship them with the function.
  outputFileTracingIncludes: {
    "/api/reports": ["./src/lib/reports/fonts/**/*", "./src/lib/reports/logos/**/*.png"],
  },
  experimental: {
    // The attendance workbook is uploaded through a Server Action.
    serverActions: { bodySizeLimit: "6mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
