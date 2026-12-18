import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le seed lit les CV et les transcriptions de fixtures/ au runtime : à embarquer dans la fonction de reset.
  outputFileTracingIncludes: { "/api/demo/reset": ["./fixtures/**/*"] },
  /* config options here */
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
