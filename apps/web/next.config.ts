import type { NextConfig } from "next";

const apiUrl = process.env.API_URL ?? "http://localhost:4100";

const config: NextConfig = {
  transpilePackages: ["@postroom/shared"],
  poweredByHeader: false,
  // Uploads pass through the rewrite below. Kept just above the API's 100 MB file
  // limit so that oversized files get its clear error instead of being cut short.
  experimental: { proxyClientMaxBodySize: "110mb" },
  // Serving the API from the same origin keeps the session cookie first-party.
  rewrites: async () => [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }],
  // Addresses from before the pages were renamed, which old emails still link to.
  redirects: async () => [
    { source: "/posts", destination: "/scheduled", permanent: false },
    { source: "/posts/new", destination: "/create", permanent: false },
    { source: "/channels", destination: "/settings", permanent: false },
    { source: "/messages/:path*", destination: "/inbox/:path*", permanent: false },
  ],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
};

export default config;
