import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the browser tests build into their own folder so they can run next to `next dev`
  distDir: process.env.NEXT_DIST_DIR || '.next',
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
