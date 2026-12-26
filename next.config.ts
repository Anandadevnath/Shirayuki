import type { NextConfig } from "next";

const POSTER_HOSTS = [
  "anizara.store",
  "cdn.anizara.store",
  "anipixcdn.co",
  "anilist.co",
  "cdn.anizone.tv",
  "asiancdn.com",
  "gogocdn.stream",
  "megaplay.cc",
  "asianload.cc",
  "hianime.at",
  "hianime.fm",
  "myanimelist.net",
  "wp.com",
  "xanime.me",
  "tmdb.org",
  "anipm.pk",
  "anime.delivery",
  "aniwaves.ru",
];

const API_ORIGIN = (() => {
  try {
    return new URL(process.env.API_BASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();

const isDev = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: process.cwd(),
  ...(process.env.BUILD_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  compress: true,
  productionBrowserSourceMaps: false,
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "zustand",
      "clsx",
      "tailwind-merge",
    ],
  },
  images: {
    unoptimized: true,
    remotePatterns: POSTER_HOSTS.flatMap((hostname) => [
      { protocol: "https", hostname },
      { protocol: "https", hostname: `**.${hostname}` },
    ]),
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    qualities: [50, 70, 75, 80, 85, 90],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "object-src 'none'",
              "base-uri 'self'",
              "frame-ancestors 'self'",
              "form-action 'self'",
              isDev ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'" : "script-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https:",
              ["media-src 'self' blob:", API_ORIGIN].filter(Boolean).join(" "),
              ["connect-src 'self'", API_ORIGIN].filter(Boolean).join(" "),
              "font-src 'self'",
              "style-src 'self' 'unsafe-inline'",
              "worker-src 'self' blob:",
            ].join("; "),
          },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), browsing-topics=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
