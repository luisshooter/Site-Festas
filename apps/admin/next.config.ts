import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  transpilePackages: ["@sitefestas/shared"],
  turbopack: {
    // Monorepo root (two levels up from apps/admin), NOT __dirname — npm
    // workspaces hoists node_modules (next, react, etc.) to the repo root,
    // and Turbopack refuses to resolve anything outside its configured
    // root. Pointing this at the app dir itself breaks resolution of every
    // hoisted dependency, including `next` itself.
    root: path.join(__dirname, "../.."),
  },
};

export default nextConfig;
