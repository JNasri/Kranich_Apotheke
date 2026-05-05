import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["[IP_ADDRESS]"],
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
