import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // drei <Html> labels mount twice under strict mode in dev and log harmless warnings
  reactStrictMode: false,
  devIndicators: false,
};

export default nextConfig;
