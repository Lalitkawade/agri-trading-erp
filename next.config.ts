import type { NextConfig } from "next";
// @ts-expect-error next-pwa type definitions
import withPWA from "next-pwa";

const pwa = withPWA({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  skipWaiting: true,
});

const nextConfig: NextConfig = {
  /* config options here */
};

export default pwa(nextConfig);
