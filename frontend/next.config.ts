import type { NextConfig } from "next";

/** Only read while building or starting: the browser always talks to its own origin. */
const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:8080";
const production = process.env.NODE_ENV === "production";

const headers = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), usb=()" },
  ...(production ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // The website uses no image that Next.js would have to resize, so this service is not offered to strangers either
  images: { unoptimized: true },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  experimental: {
    // Reading a scanned document can take longer than the 30 seconds Next.js allows by default
    proxyTimeout: 60_000,
    // Copies of public data stay in memory, where they have a limit. On the disk nobody would ever delete them
    isrFlushToDisk: false,
  },
  headers: async () => [
    { source: "/:path*", headers },
    // The names of the 3D models and their pictures change with their content
    { source: "/organs/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
  ],
  rewrites: async () => [{ source: "/api/v1/:path*", destination: `${backend}/api/v1/:path*` }],
};

export default nextConfig;
