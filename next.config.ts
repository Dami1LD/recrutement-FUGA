import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le seed lit les CV et les transcriptions de fixtures/ au runtime : à embarquer dans la fonction de reset.
  outputFileTracingIncludes: { "/api/demo/reset": ["./fixtures/**/*"] },
  // Audio d'entretien envoyé à la server action `transcrireAudio` : 3,8 Mo max + multipart, sous les 4,5 Mo de Vercel.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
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
