import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  turbopack: { root: path.resolve(__dirname) },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
