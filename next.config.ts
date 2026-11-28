import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // Lets the e2e server run alongside your own `npm run dev` without sharing .next/.
  distDir: process.env.NEXT_DIST_DIR || '.next',
};

export default nextConfig;
