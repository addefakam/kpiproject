import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Faayiloonni seed (JSON, workbook) fi qajeelfamni function server keessatti akka argamaniif
  outputFileTracingIncludes: {
    "/**": ["./seed/**/*", "./docs/**/*"],
  },
  experimental: {
    authInterrupts: true,
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
