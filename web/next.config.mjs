import createNextIntlPlugin from "next-intl/plugin";

import { fileURLToPath } from "node:url";

// Run `NEXT_EXPORT=1 next build` for static files in web/out, ready for the nginx document root. Leave it unset
// in development to keep API proxying and hot reload.
const isExport = process.env.NEXT_EXPORT === "1";
// The Vercel demo uses mock data throughout and needs no API proxy.
const isMock = process.env.NEXT_PUBLIC_MOCK === "1";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Ignore parent lockfiles when resolving the root and asset paths.
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
  reactCompiler: true,
  // Allow LAN access to /_next/* and hot reload during development even when IPs change. Next requires a
  // wildcard per segment, so "*.*.*.*" matches any IPv4 address.
  allowedDevOrigins: ["*.*.*.*"],
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  ...(isExport
    ? {
        // Static exports need no Node runtime. Skip image optimization and emit <route>/index.html.
        output: "export",
        images: { unoptimized: true },
        trailingSlash: true,
      }
    : isMock
      ? {
          // The Vercel demo uses mock data and needs no API proxy.
          images: { unoptimized: true },
        }
      : {
          // Proxy /api/* to the Go backend in development. AUTOPENTEST_API overrides the default port of 8787.
          async rewrites() {
            const backend = process.env.AUTOPENTEST_API ?? "http://localhost:8787";
            return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
          },
        }),
};

// next-intl 플러그인. 요청 설정은 src/i18n/request.ts 에 둔다. i18n 경로 라우팅을
// 쓰지 않으므로 미들웨어는 추가하지 않는다(정적 내보내기 output: "export" 와 호환).
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
