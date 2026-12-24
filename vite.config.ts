import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Link previews need absolute image URLs. Vercel provides the production domain at build time.
const host = process.env.SITE_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "";
const origin = host && !host.startsWith("http") ? `https://${host}` : host.replace(/\/$/, "");

export default defineConfig({
  plugins: [react(), { name: "site-url", transformIndexHtml: (html) => html.replaceAll("%SITE_URL%", origin) }],
});
