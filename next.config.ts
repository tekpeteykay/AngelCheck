import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      { protocol: "https", hostname: "images.pexels.com" },
    ],
  },
  experimental: {
    // Room for one resized photo per upload from the admin media library.
    serverActions: { bodySizeLimit: "4mb" },
  },
  poweredByHeader: false,
};

export default nextConfig;
