import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Thunderstrike's raw WebGL setup breaks under React's dev-mode
  // double-invoke, so strict mode stays off in the store app. Admin has no
  // such component and keeps the (better) default `true`.
  reactStrictMode: false,
  transpilePackages: ["@sitefestas/shared"],
  turbopack: {
    // Monorepo root (two levels up from apps/store), NOT __dirname — npm
    // workspaces hoists node_modules (next, react, etc.) to the repo root,
    // and Turbopack refuses to resolve anything outside its configured
    // root. Pointing this at the app dir itself breaks resolution of every
    // hoisted dependency, including `next` itself.
    root: path.join(__dirname, "../.."),
  },
};

export default nextConfig;
